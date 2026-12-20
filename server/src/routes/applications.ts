import { Router } from 'express';
import { z } from 'zod';
import { getDb, insertAndGetId, parseJsonArray, toBool } from '../db/index.js';
import { requireAuth, requireEmployer, requireWorker } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createNotification, logAudit } from '../services/audit.js';

const router = Router();

const applySchema = z.object({
  jobId: z.coerce.number().int().positive('Invalid job ID.'),
  workerNote: z.string().trim().max(300).optional().default(''),
});

const updateApplicationStatusSchema = z.object({
  status: z.enum(['accepted', 'rejected', 'withdrawn', 'completed']),
});

router.post('/', requireWorker, validateBody(applySchema), async (req, res, next) => {
  try {
    const { jobId, workerNote } = req.body as z.infer<typeof applySchema>;
    const workerId = req.user!.id;
    const db = getDb();

    const applicationId = await db.transaction(async (tx) => {
      const job = await tx.queryOne<{
        id: number;
        employer_id: number;
        title: string;
        status: string;
        job_date: string;
        workers_required: number;
        is_demo: number | boolean;
      }>('SELECT id, employer_id, title, status, job_date, workers_required, is_demo FROM jobs WHERE id = $1', [
        jobId,
      ]);

      if (!job) {
        const err = new Error('Job not found.') as Error & { status?: number };
        err.status = 404;
        throw err;
      }
      if (Number(job.employer_id) === workerId) {
        const err = new Error('You cannot apply to your own job post.') as Error & { status?: number };
        err.status = 400;
        throw err;
      }
      if (job.status !== 'open') {
        const err = new Error('This job is no longer accepting applications.') as Error & { status?: number };
        err.status = 400;
        throw err;
      }
      const today = new Date().toISOString().slice(0, 10);
      if (String(job.job_date).slice(0, 10) < today) {
        const err = new Error('This job date has already passed.') as Error & { status?: number };
        err.status = 400;
        throw err;
      }

      const existing = await tx.queryOne<{ id: number }>(
        'SELECT id FROM applications WHERE job_id = $1 AND worker_id = $2',
        [jobId, workerId]
      );
      if (existing) {
        const err = new Error('You have already applied for this job.') as Error & { status?: number };
        err.status = 409;
        throw err;
      }

      const acceptedRow = await tx.queryOne<{ cnt: number | string }>(
        `SELECT COUNT(*) AS cnt FROM applications WHERE job_id = $1 AND application_status IN ('accepted', 'completed')`,
        [jobId]
      );
      if (Number(acceptedRow?.cnt ?? 0) >= Number(job.workers_required)) {
        const err = new Error('All worker positions for this job have already been filled.') as Error & {
          status?: number;
        };
        err.status = 409;
        throw err;
      }

      const id = await insertAndGetId(
        tx,
        `INSERT INTO applications (job_id, worker_id, application_status, worker_note)
         VALUES ($1, $2, 'pending', $3)`,
        [jobId, workerId, workerNote]
      );

      await createNotification(tx, {
        userId: Number(job.employer_id),
        type: 'new_application',
        title: 'New Job Application',
        message: `${req.user!.fullName} applied for "${job.title}".`,
        relatedJobId: jobId,
      });

      await logAudit(tx, {
        actorId: workerId,
        action: 'apply_job',
        entityType: 'application',
        entityId: id,
        details: { jobId, isDemo: toBool(job.is_demo) },
      });

      return id;
    });

    res.status(201).json({
      message: 'Application submitted successfully.',
      applicationId,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/mine', requireWorker, async (req, res, next) => {
  try {
    const db = getDb();
    const workerId = req.user!.id;

    const rows = await db.query<Record<string, unknown>>(
      `SELECT a.*, j.title, j.category, j.job_location, j.daily_wage_min, j.daily_wage_max,
              j.working_hours, j.job_date, j.duration, j.is_urgent, j.status AS job_status,
              j.is_demo, j.employer_id,
              ep.employer_name, ep.verification_status, ep.contact_information,
              ep.average_rating AS employer_rating,
              (SELECT COUNT(*) FROM reviews r WHERE r.job_id = j.id AND r.reviewer_id = $1 AND r.reviewee_id = j.employer_id) AS has_reviewed
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE a.worker_id = $1
       ORDER BY a.updated_at DESC`,
      [workerId]
    );

    const applications = rows.map((r) => {
      const status = String(r.application_status);
      const canViewContact = status === 'accepted' || status === 'completed';
      return {
        id: Number(r.id),
        jobId: Number(r.job_id),
        employerId: Number(r.employer_id),
        applicationStatus: status,
        workerNote: String(r.worker_note || ''),
        appliedAt: String(r.applied_at),
        updatedAt: String(r.updated_at),
        job: {
          title: String(r.title),
          category: String(r.category),
          jobLocation: String(r.job_location),
          dailyWageMin: Number(r.daily_wage_min),
          dailyWageMax: Number(r.daily_wage_max),
          workingHours: String(r.working_hours),
          jobDate: String(r.job_date).slice(0, 10),
          duration: String(r.duration),
          isUrgent: toBool(r.is_urgent),
          status: String(r.job_status),
          isDemo: toBool(r.is_demo),
        },
        employerName: String(r.employer_name),
        employerVerificationStatus: String(r.verification_status),
        employerRating: Number(r.employer_rating || 0),
        employerContactInformation: canViewContact ? String(r.contact_information) : null,
        canReview: status === 'completed' && Number(r.has_reviewed || 0) === 0,
        hasReviewed: Number(r.has_reviewed || 0) > 0,
      };
    });

    res.json({ applications });
  } catch (err) {
    next(err);
  }
});

router.get('/job/:jobId', requireEmployer, async (req, res, next) => {
  try {
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }

    const db = getDb();
    const job = await db.queryOne<{ id: number; employer_id: number; workers_required: number; title: string }>(
      'SELECT id, employer_id, workers_required, title FROM jobs WHERE id = $1',
      [jobId]
    );
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (Number(job.employer_id) !== req.user!.id) {
      res.status(403).json({ error: 'You can only view applicants for your own jobs.' });
      return;
    }

    const rows = await db.query<Record<string, unknown>>(
      `SELECT a.*, u.full_name, u.phone_number, u.preferred_language,
              wp.location_name, wp.skills, wp.expected_daily_wage, wp.availability,
              wp.average_rating, wp.review_count,
              (SELECT COUNT(*) FROM reviews r WHERE r.job_id = a.job_id AND r.reviewer_id = $2 AND r.reviewee_id = a.worker_id) AS has_reviewed
       FROM applications a
       JOIN users u ON u.id = a.worker_id
       JOIN worker_profiles wp ON wp.user_id = a.worker_id
       WHERE a.job_id = $1
       ORDER BY a.applied_at DESC`,
      [jobId, req.user!.id]
    );

    const applicants = rows.map((r) => {
      const status = String(r.application_status);
      const revealPhone = status === 'accepted' || status === 'completed';
      return {
        id: Number(r.id),
        jobId: Number(r.job_id),
        workerId: Number(r.worker_id),
        applicationStatus: status,
        workerNote: String(r.worker_note || ''),
        appliedAt: String(r.applied_at),
        updatedAt: String(r.updated_at),
        worker: {
          fullName: String(r.full_name),
          phoneNumber: revealPhone ? String(r.phone_number) : null,
          locationName: String(r.location_name || ''),
          skills: parseJsonArray(r.skills),
          expectedDailyWage: r.expected_daily_wage !== null ? Number(r.expected_daily_wage) : null,
          availability: String(r.availability),
          averageRating: Number(r.average_rating || 0),
          reviewCount: Number(r.review_count || 0),
          preferredLanguage: String(r.preferred_language),
        },
        canReview: status === 'completed' && Number(r.has_reviewed || 0) === 0,
        hasReviewed: Number(r.has_reviewed || 0) > 0,
      };
    });

    res.json({
      job: {
        id: Number(job.id),
        title: job.title,
        workersRequired: Number(job.workers_required),
      },
      applicants,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireAuth, validateBody(updateApplicationStatusSchema), async (req, res, next) => {
  try {
    const applicationId = Number(req.params.id);
    if (!Number.isInteger(applicationId) || applicationId <= 0) {
      res.status(400).json({ error: 'Invalid application ID.' });
      return;
    }

    const { status: nextStatus } = req.body as z.infer<typeof updateApplicationStatusSchema>;
    const actorId = req.user!.id;
    const db = getDb();

    const updated = await db.transaction(async (tx) => {
      const appRow = await tx.queryOne<{
        id: number;
        job_id: number;
        worker_id: number;
        application_status: string;
        employer_id: number;
        workers_required: number;
        job_title: string;
        employer_name: string;
      }>(
        `SELECT a.id, a.job_id, a.worker_id, a.application_status,
                j.employer_id, j.workers_required, j.title AS job_title,
                ep.employer_name
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN employer_profiles ep ON ep.user_id = j.employer_id
         WHERE a.id = $1`,
        [applicationId]
      );

      if (!appRow) {
        const err = new Error('Application not found.') as Error & { status?: number };
        err.status = 404;
        throw err;
      }

      const isWorkerOwner = Number(appRow.worker_id) === actorId;
      const isEmployerOwner = Number(appRow.employer_id) === actorId;

      if (nextStatus === 'withdrawn') {
        if (!isWorkerOwner) {
          const err = new Error('Only the applying worker can withdraw this application.') as Error & {
            status?: number;
          };
          err.status = 403;
          throw err;
        }
        if (appRow.application_status !== 'pending') {
          const err = new Error('Only pending applications can be withdrawn.') as Error & { status?: number };
          err.status = 400;
          throw err;
        }
      } else {
        if (!isEmployerOwner) {
          const err = new Error('Only the owning employer can manage this application.') as Error & {
            status?: number;
          };
          err.status = 403;
          throw err;
        }

        if (nextStatus === 'accepted') {
          if (appRow.application_status !== 'pending') {
            const err = new Error('Only pending applications can be accepted.') as Error & { status?: number };
            err.status = 400;
            throw err;
          }
          const acceptedRow = await tx.queryOne<{ cnt: number | string }>(
            `SELECT COUNT(*) AS cnt FROM applications WHERE job_id = $1 AND application_status IN ('accepted', 'completed')`,
            [appRow.job_id]
          );
          const acceptedCount = Number(acceptedRow?.cnt ?? 0);
          if (acceptedCount >= Number(appRow.workers_required)) {
            const err = new Error(
              'All required worker spots for this job are already filled. Increase Workers Required on the job post to accept more.'
            ) as Error & { status?: number };
            err.status = 409;
            throw err;
          }
        } else if (nextStatus === 'rejected') {
          if (appRow.application_status !== 'pending') {
            const err = new Error('Only pending applications can be rejected.') as Error & { status?: number };
            err.status = 400;
            throw err;
          }
        } else if (nextStatus === 'completed') {
          if (appRow.application_status !== 'accepted') {
            const err = new Error('Only accepted applications can be marked completed.') as Error & {
              status?: number;
            };
            err.status = 400;
            throw err;
          }
        }
      }

      const now = new Date().toISOString();
      await tx.execute(
        'UPDATE applications SET application_status = $1, updated_at = $2 WHERE id = $3',
        [nextStatus, now, applicationId]
      );

      if (nextStatus === 'accepted' || nextStatus === 'rejected' || nextStatus === 'completed') {
        const titles: Record<string, string> = {
          accepted: 'Application Accepted',
          rejected: 'Application Not Selected',
          completed: 'Job Marked Completed',
        };
        const messages: Record<string, string> = {
          accepted: `${appRow.employer_name} accepted your application for "${appRow.job_title}". You can now view employer contact details.`,
          rejected: `${appRow.employer_name} did not select your application for "${appRow.job_title}".`,
          completed: `"${appRow.job_title}" was marked completed. You can now leave a rating and review.`,
        };
        await createNotification(tx, {
          userId: Number(appRow.worker_id),
          type: `application_${nextStatus}`,
          title: titles[nextStatus],
          message: messages[nextStatus],
          relatedJobId: Number(appRow.job_id),
        });
      }

      await logAudit(tx, {
        actorId,
        action: `application_${nextStatus}`,
        entityType: 'application',
        entityId: applicationId,
        details: { jobId: Number(appRow.job_id) },
      });

      return { id: applicationId, status: nextStatus };
    });

    res.json({
      message: `Application updated to ${updated.status}.`,
      ...updated,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
