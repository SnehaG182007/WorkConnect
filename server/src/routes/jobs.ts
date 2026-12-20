import { Router } from 'express';
import { z } from 'zod';
import { getDb, insertAndGetId, parseJsonArray, toBool } from '../db/index.js';
import { hasWorkerRole, requireEmployer } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { logAudit } from '../services/audit.js';
import { computeJobMatch, type WorkerMatchProfile } from '../services/matching.js';

const router = Router();

export const JOB_CATEGORIES = [
  'Construction',
  'Painting',
  'Plumbing',
  'Electrical work',
  'Farming',
  'Cleaning',
  'Driving',
  'Cooking',
  'Housekeeping',
] as const;

const createJobSchema = z
  .object({
    title: z.string().trim().min(4, 'Job title must be at least 4 characters.').max(120),
    description: z.string().trim().min(10, 'Description must be at least 10 characters.').max(2000),
    category: z.string().trim().min(2, 'Category is required.').max(60),
    requiredSkills: z
      .array(z.string().trim().min(1).max(50))
      .min(1, 'Specify at least one required skill.')
      .max(15),
    jobLocation: z.string().trim().min(2, 'Job location is required.').max(150),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    dailyWageMin: z.coerce
      .number()
      .int('Daily wage must be a whole number.')
      .min(100, 'Minimum daily wage must be at least ₹100.')
      .max(50000),
    dailyWageMax: z.coerce
      .number()
      .int('Daily wage must be a whole number.')
      .min(100, 'Maximum daily wage must be at least ₹100.')
      .max(50000),
    workingHours: z.string().trim().min(3, 'Working hours are required.').max(80),
    workersRequired: z.coerce
      .number()
      .int()
      .min(1, 'At least 1 worker is required.')
      .max(100, 'Maximum 100 workers per post.'),
    jobDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Job date must be in YYYY-MM-DD format.')
      .refine((val) => {
        const today = new Date().toISOString().slice(0, 10);
        return val >= today;
      }, 'Job date cannot be in the past.'),
    duration: z.string().trim().min(2, 'Duration is required.').max(60),
    isUrgent: z.boolean().default(false),
  })
  .refine((data) => data.dailyWageMax >= data.dailyWageMin, {
    message: 'Maximum daily wage must be greater than or equal to minimum daily wage.',
    path: ['dailyWageMax'],
  });

const updateJobSchema = z
  .object({
    title: z.string().trim().min(4).max(120),
    description: z.string().trim().min(10).max(2000),
    category: z.string().trim().min(2).max(60),
    requiredSkills: z.array(z.string().trim().min(1).max(50)).min(1).max(15),
    jobLocation: z.string().trim().min(2).max(150),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    dailyWageMin: z.coerce.number().int().min(100).max(50000),
    dailyWageMax: z.coerce.number().int().min(100).max(50000),
    workingHours: z.string().trim().min(3).max(80),
    workersRequired: z.coerce.number().int().min(1).max(100),
    jobDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Job date must be in YYYY-MM-DD format.'),
    duration: z.string().trim().min(2).max(60),
    isUrgent: z.boolean().default(false),
  })
  .refine((data) => data.dailyWageMax >= data.dailyWageMin, {
    message: 'Maximum daily wage must be greater than or equal to minimum daily wage.',
    path: ['dailyWageMax'],
  });

const statusUpdateSchema = z.object({
  status: z.enum(['open', 'closed', 'completed']),
});

async function getWorkerMatchProfile(userId: number): Promise<WorkerMatchProfile | null> {
  const db = getDb();
  const wp = await db.queryOne<Record<string, unknown>>(
    'SELECT * FROM worker_profiles WHERE user_id = $1',
    [userId]
  );
  if (!wp) return null;
  return {
    locationName: String(wp.location_name || ''),
    latitude: wp.latitude !== null && wp.latitude !== undefined ? Number(wp.latitude) : null,
    longitude: wp.longitude !== null && wp.longitude !== undefined ? Number(wp.longitude) : null,
    locationConsent: toBool(wp.location_consent),
    skills: parseJsonArray(wp.skills),
    expectedDailyWage:
      wp.expected_daily_wage !== null && wp.expected_daily_wage !== undefined
        ? Number(wp.expected_daily_wage)
        : null,
    availability: (wp.availability as WorkerMatchProfile['availability']) || 'available_now',
  };
}

router.get('/', async (req, res, next) => {
  try {
    const db = getDb();
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const location = typeof req.query.location === 'string' ? req.query.location.trim().toLowerCase() : '';
    const minWage = req.query.minWage ? Number(req.query.minWage) : null;
    const maxWage = req.query.maxWage ? Number(req.query.maxWage) : null;
    const date = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    const duration = typeof req.query.duration === 'string' ? req.query.duration.trim().toLowerCase() : '';
    const urgentOnly = req.query.urgent === 'true';
    const includeDemo = req.query.includeDemo !== 'false';
    const sortBy = typeof req.query.sort === 'string' ? req.query.sort : 'recommended';

    const rows = await db.query<Record<string, unknown>>(
      `SELECT j.*, ep.employer_name, ep.employer_type, ep.verification_status,
              ep.average_rating AS employer_rating, ep.review_count AS employer_review_count,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.application_status IN ('accepted', 'completed')) AS accepted_count
       FROM jobs j
       JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE j.status = 'open'
       ORDER BY j.is_urgent DESC, j.created_at DESC`
    );

    const workerProfile =
      req.user && hasWorkerRole(req.user) ? await getWorkerMatchProfile(req.user.id) : null;

    const myAppsMap = new Map<number, string>();
    if (req.user && hasWorkerRole(req.user)) {
      const myApps = await db.query<{ job_id: number; application_status: string }>(
        'SELECT job_id, application_status FROM applications WHERE worker_id = $1',
        [req.user.id]
      );
      for (const app of myApps) {
        myAppsMap.set(Number(app.job_id), app.application_status);
      }
    }

    let items = rows.map((row) => {
      const requiredSkills = parseJsonArray(row.required_skills);
      const isUrgent = toBool(row.is_urgent);
      const isDemo = toBool(row.is_demo);
      const jobId = Number(row.id);
      const jobLocation = String(row.job_location);
      const latitude = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
      const longitude = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
      const dailyWageMin = Number(row.daily_wage_min);
      const dailyWageMax = Number(row.daily_wage_max);
      const jobDate = String(row.job_date).slice(0, 10);

      const match = workerProfile
        ? computeJobMatch(workerProfile, {
            requiredSkills,
            category: String(row.category),
            jobLocation,
            latitude,
            longitude,
            dailyWageMin,
            dailyWageMax,
            jobDate,
          })
        : null;

      return {
        id: jobId,
        employerId: Number(row.employer_id),
        employerName: String(row.employer_name),
        employerType: String(row.employer_type),
        employerVerificationStatus: String(row.verification_status),
        employerRating: Number(row.employer_rating || 0),
        employerReviewCount: Number(row.employer_review_count || 0),
        title: String(row.title),
        description: String(row.description),
        category: String(row.category),
        requiredSkills,
        jobLocation,
        latitude,
        longitude,
        dailyWageMin,
        dailyWageMax,
        workingHours: String(row.working_hours),
        workersRequired: Number(row.workers_required),
        acceptedCount: Number(row.accepted_count || 0),
        jobDate,
        duration: String(row.duration),
        isUrgent,
        status: String(row.status),
        isDemo,
        createdAt: String(row.created_at),
        myApplicationStatus: myAppsMap.get(jobId) ?? null,
        match,
      };
    });

    items = items.filter((job) => {
      if (!includeDemo && job.isDemo) return false;
      if (category && category !== 'all' && job.category.toLowerCase() !== category.toLowerCase()) return false;
      if (location && !job.jobLocation.toLowerCase().includes(location)) return false;
      if (minWage !== null && !Number.isNaN(minWage) && job.dailyWageMax < minWage) return false;
      if (maxWage !== null && !Number.isNaN(maxWage) && job.dailyWageMin > maxWage) return false;
      if (date && job.jobDate !== date) return false;
      if (duration && !job.duration.toLowerCase().includes(duration)) return false;
      if (urgentOnly && !job.isUrgent) return false;
      if (q) {
        const haystack = [
          job.title,
          job.description,
          job.category,
          job.jobLocation,
          job.employerName,
          ...job.requiredSkills,
        ]
          .join(' ')
          .toLowerCase();
        const terms = q.split(/\s+/).filter(Boolean);
        if (!terms.every((t) => haystack.includes(t))) return false;
      }
      return true;
    });

    if (sortBy === 'wage_high') {
      items.sort((a, b) => b.dailyWageMax - a.dailyWageMax);
    } else if (sortBy === 'recent') {
      items.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } else if (workerProfile) {
      items.sort((a, b) => {
        const scoreDiff = (b.match?.matchScore ?? 0) - (a.match?.matchScore ?? 0);
        if (scoreDiff !== 0) return scoreDiff;
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
    } else {
      items.sort((a, b) => {
        if (a.isDemo !== b.isDemo) return a.isDemo ? 1 : -1;
        if (a.isUrgent !== b.isUrgent) return a.isUrgent ? -1 : 1;
        return b.createdAt.localeCompare(a.createdAt);
      });
    }

    res.json({ jobs: items, total: items.length });
  } catch (err) {
    next(err);
  }
});

router.get('/employer/mine', requireEmployer, async (req, res, next) => {
  try {
    const db = getDb();
    const employerId = req.user!.id;

    const rows = await db.query<Record<string, unknown>>(
      `SELECT j.*,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) AS total_applicants,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.application_status = 'pending') AS pending_applicants,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.application_status = 'accepted') AS accepted_applicants,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.application_status = 'completed') AS completed_applicants
       FROM jobs j
       WHERE j.employer_id = $1
       ORDER BY j.created_at DESC`,
      [employerId]
    );

    const jobs = rows.map((r) => ({
      id: Number(r.id),
      employerId: Number(r.employer_id),
      title: String(r.title),
      description: String(r.description),
      category: String(r.category),
      requiredSkills: parseJsonArray(r.required_skills),
      jobLocation: String(r.job_location),
      latitude: r.latitude !== null && r.latitude !== undefined ? Number(r.latitude) : null,
      longitude: r.longitude !== null && r.longitude !== undefined ? Number(r.longitude) : null,
      dailyWageMin: Number(r.daily_wage_min),
      dailyWageMax: Number(r.daily_wage_max),
      workingHours: String(r.working_hours),
      workersRequired: Number(r.workers_required),
      jobDate: String(r.job_date).slice(0, 10),
      duration: String(r.duration),
      isUrgent: toBool(r.is_urgent),
      status: String(r.status),
      isDemo: toBool(r.is_demo),
      createdAt: String(r.created_at),
      totalApplicants: Number(r.total_applicants || 0),
      pendingApplicants: Number(r.pending_applicants || 0),
      acceptedApplicants: Number(r.accepted_applicants || 0),
      completedApplicants: Number(r.completed_applicants || 0),
    }));

    const stats = {
      activeJobs: jobs.filter((j) => j.status === 'open').length,
      totalApplicants: jobs.reduce((sum, j) => sum + j.totalApplicants, 0),
      acceptedApplications: jobs.reduce((sum, j) => sum + j.acceptedApplicants + j.completedApplicants, 0),
      jobsNeedingAttention: jobs.filter((j) => j.status === 'open' && j.pendingApplicants > 0).length,
    };

    res.json({ jobs, stats });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }

    const db = getDb();
    const row = await db.queryOne<Record<string, unknown>>(
      `SELECT j.*, ep.employer_name, ep.employer_type, ep.location AS employer_location,
              ep.verification_status, ep.contact_information,
              ep.average_rating AS employer_rating, ep.review_count AS employer_review_count,
              (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.application_status IN ('accepted', 'completed')) AS accepted_count
       FROM jobs j
       JOIN employer_profiles ep ON ep.user_id = j.employer_id
       WHERE j.id = $1`,
      [jobId]
    );

    if (!row) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }

    const employerId = Number(row.employer_id);
    const isOwner = req.user?.id === employerId;
    let myApplication: { id: number; status: string; workerNote: string; appliedAt: string } | null = null;

    if (req.user) {
      const appRow = await db.queryOne<{
        id: number;
        application_status: string;
        worker_note: string;
        applied_at: string;
      }>('SELECT id, application_status, worker_note, applied_at FROM applications WHERE job_id = $1 AND worker_id = $2', [
        jobId,
        req.user.id,
      ]);
      if (appRow) {
        myApplication = {
          id: Number(appRow.id),
          status: appRow.application_status,
          workerNote: appRow.worker_note,
          appliedAt: String(appRow.applied_at),
        };
      }
    }

    const isAcceptedOrCompleted =
      myApplication?.status === 'accepted' || myApplication?.status === 'completed';
    const canViewContact = isOwner || isAcceptedOrCompleted;

    const requiredSkills = parseJsonArray(row.required_skills);
    const workerProfile =
      req.user && hasWorkerRole(req.user) ? await getWorkerMatchProfile(req.user.id) : null;
    const jobLocation = String(row.job_location);
    const latitude = row.latitude !== null && row.latitude !== undefined ? Number(row.latitude) : null;
    const longitude = row.longitude !== null && row.longitude !== undefined ? Number(row.longitude) : null;
    const dailyWageMin = Number(row.daily_wage_min);
    const dailyWageMax = Number(row.daily_wage_max);
    const jobDate = String(row.job_date).slice(0, 10);

    const match = workerProfile
      ? computeJobMatch(workerProfile, {
          requiredSkills,
          category: String(row.category),
          jobLocation,
          latitude,
          longitude,
          dailyWageMin,
          dailyWageMax,
          jobDate,
        })
      : null;

    res.json({
      job: {
        id: Number(row.id),
        employerId,
        employerName: String(row.employer_name),
        employerType: String(row.employer_type),
        employerLocation: String(row.employer_location),
        employerVerificationStatus: String(row.verification_status),
        employerRating: Number(row.employer_rating || 0),
        employerReviewCount: Number(row.employer_review_count || 0),
        employerContactInformation: canViewContact ? String(row.contact_information) : null,
        title: String(row.title),
        description: String(row.description),
        category: String(row.category),
        requiredSkills,
        jobLocation,
        latitude,
        longitude,
        dailyWageMin,
        dailyWageMax,
        workingHours: String(row.working_hours),
        workersRequired: Number(row.workers_required),
        acceptedCount: Number(row.accepted_count || 0),
        jobDate,
        duration: String(row.duration),
        isUrgent: toBool(row.is_urgent),
        status: String(row.status),
        isDemo: toBool(row.is_demo),
        createdAt: String(row.created_at),
        myApplication,
        match,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireEmployer, validateBody(createJobSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof createJobSchema>;
    const db = getDb();
    const employerId = req.user!.id;

    const jobId = await db.transaction(async (tx) => {
      const id = await insertAndGetId(
        tx,
        `INSERT INTO jobs (
          employer_id, title, description, category, required_skills,
          job_location, latitude, longitude, daily_wage_min, daily_wage_max,
          working_hours, workers_required, job_date, duration, is_urgent, status, is_demo
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'open', $16)`,
        [
          employerId,
          body.title,
          body.description,
          body.category,
          JSON.stringify(body.requiredSkills),
          body.jobLocation,
          body.latitude ?? null,
          body.longitude ?? null,
          body.dailyWageMin,
          body.dailyWageMax,
          body.workingHours,
          body.workersRequired,
          body.jobDate,
          body.duration,
          body.isUrgent,
          false,
        ]
      );
      await logAudit(tx, {
        actorId: employerId,
        action: 'create_job',
        entityType: 'job',
        entityId: id,
      });
      return id;
    });

    res.status(201).json({
      message: 'Job posted successfully.',
      jobId,
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireEmployer, validateBody(updateJobSchema), async (req, res, next) => {
  try {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }

    const db = getDb();
    const existing = await db.queryOne<{ id: number; employer_id: number }>(
      'SELECT id, employer_id FROM jobs WHERE id = $1',
      [jobId]
    );
    if (!existing) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (Number(existing.employer_id) !== req.user!.id) {
      res.status(403).json({ error: 'You can only edit your own job posts.' });
      return;
    }

    const body = req.body as z.infer<typeof updateJobSchema>;
    const acceptedRow = await db.queryOne<{ cnt: number | string }>(
      `SELECT COUNT(*) AS cnt FROM applications WHERE job_id = $1 AND application_status IN ('accepted', 'completed')`,
      [jobId]
    );
    const acceptedCount = Number(acceptedRow?.cnt ?? 0);
    if (body.workersRequired < acceptedCount) {
      res.status(400).json({
        error: `Workers required cannot be less than the ${acceptedCount} already accepted workers.`,
      });
      return;
    }

    await db.transaction(async (tx) => {
      await tx.execute(
        `UPDATE jobs
         SET title = $1, description = $2, category = $3, required_skills = $4,
             job_location = $5, latitude = $6, longitude = $7,
             daily_wage_min = $8, daily_wage_max = $9, working_hours = $10,
             workers_required = $11, job_date = $12, duration = $13, is_urgent = $14,
             updated_at = $15
         WHERE id = $16`,
        [
          body.title,
          body.description,
          body.category,
          JSON.stringify(body.requiredSkills),
          body.jobLocation,
          body.latitude ?? null,
          body.longitude ?? null,
          body.dailyWageMin,
          body.dailyWageMax,
          body.workingHours,
          body.workersRequired,
          body.jobDate,
          body.duration,
          body.isUrgent,
          new Date().toISOString(),
          jobId,
        ]
      );
      await logAudit(tx, {
        actorId: req.user!.id,
        action: 'update_job',
        entityType: 'job',
        entityId: jobId,
      });
    });

    res.json({ message: 'Job updated successfully.' });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/status', requireEmployer, validateBody(statusUpdateSchema), async (req, res, next) => {
  try {
    const jobId = Number(req.params.id);
    if (!Number.isInteger(jobId) || jobId <= 0) {
      res.status(400).json({ error: 'Invalid job ID.' });
      return;
    }

    const db = getDb();
    const existing = await db.queryOne<{ id: number; employer_id: number }>(
      'SELECT id, employer_id FROM jobs WHERE id = $1',
      [jobId]
    );
    if (!existing) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    if (Number(existing.employer_id) !== req.user!.id) {
      res.status(403).json({ error: 'You can only manage your own job posts.' });
      return;
    }

    const { status } = req.body as z.infer<typeof statusUpdateSchema>;
    await db.transaction(async (tx) => {
      await tx.execute('UPDATE jobs SET status = $1, updated_at = $2 WHERE id = $3', [
        status,
        new Date().toISOString(),
        jobId,
      ]);
      await logAudit(tx, {
        actorId: req.user!.id,
        action: `job_status_${status}`,
        entityType: 'job',
        entityId: jobId,
      });
    });

    res.json({ message: `Job status updated to ${status}.`, status });
  } catch (err) {
    next(err);
  }
});

export default router;
