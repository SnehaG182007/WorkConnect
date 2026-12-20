import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { getDb, insertAndGetId, parseJsonArray, toBool } from '../db/index.js';
import { requireEmployer, requireWorker } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { createNotification, logAudit } from '../services/audit.js';
import { calculateProfileCompletion } from '../utils/security.js';

const router = Router();

const updateWorkerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  preferredLanguage: z.enum(['en', 'kn']),
  locationName: z.string().trim().min(2, 'Location is required.').max(150),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationConsent: z.boolean(),
  skills: z.array(z.string().trim().min(1).max(50)).min(1, 'Select at least one skill.').max(20),
  expectedDailyWage: z.coerce.number().int().min(100, 'Wage must be at least ₹100.').max(25000),
  availability: z.enum(['available_now', 'weekdays', 'weekends', 'unavailable']),
});

const availabilitySchema = z.object({
  availability: z.enum(['available_now', 'weekdays', 'weekends', 'unavailable']),
});

const updateEmployerProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name is required.').max(100),
  preferredLanguage: z.enum(['en', 'kn']),
  employerName: z.string().trim().min(2, 'Business or employer name is required.').max(120),
  employerType: z.enum(['individual', 'business', 'contractor']),
  location: z.string().trim().min(2, 'Location is required.').max(200),
  contactInformation: z.string().trim().min(5, 'Contact information is required.').max(250),
});

const verificationRequestSchema = z.object({
  documentType: z.enum(['gst_registration', 'shop_establishment', 'govt_id_masked', 'local_business_ref']),
  referenceNote: z
    .string()
    .trim()
    .min(5, 'Please provide a brief verification reference note (no full sensitive ID numbers).')
    .max(300),
});

const verifyDecisionSchema = z.object({
  status: z.enum(['verified', 'rejected']),
  reviewedBy: z.string().trim().min(2).max(100).default('Verification Team'),
});

router.get('/worker', requireWorker, async (req, res, next) => {
  try {
    const db = getDb();
    const wp = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM worker_profiles WHERE user_id = $1',
      [req.user!.id]
    );
    if (!wp) {
      res.status(404).json({ error: 'Worker profile not found.' });
      return;
    }

    res.json({
      user: req.user,
      workerProfile: {
        userId: Number(wp.user_id),
        locationName: String(wp.location_name || ''),
        latitude: wp.latitude !== null && wp.latitude !== undefined ? Number(wp.latitude) : null,
        longitude: wp.longitude !== null && wp.longitude !== undefined ? Number(wp.longitude) : null,
        locationConsent: toBool(wp.location_consent),
        skills: parseJsonArray(wp.skills),
        expectedDailyWage: wp.expected_daily_wage !== null ? Number(wp.expected_daily_wage) : null,
        availability: String(wp.availability || 'available_now'),
        profileCompletion: Number(wp.profile_completion || 0),
        averageRating: Number(wp.average_rating || 0),
        reviewCount: Number(wp.review_count || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.put('/worker', requireWorker, validateBody(updateWorkerProfileSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof updateWorkerProfileSchema>;
    const userId = req.user!.id;
    const consent = Boolean(body.locationConsent && body.latitude != null && body.longitude != null);
    const completion = calculateProfileCompletion({
      fullName: body.fullName,
      phoneNumber: req.user!.phoneNumber,
      locationName: body.locationName,
      skills: body.skills,
      expectedDailyWage: body.expectedDailyWage,
      availability: body.availability,
      preferredLanguage: body.preferredLanguage,
    });

    const db = getDb();
    const now = new Date().toISOString();
    await db.transaction(async (tx) => {
      await tx.execute(
        'UPDATE users SET full_name = $1, preferred_language = $2, updated_at = $3 WHERE id = $4',
        [body.fullName, body.preferredLanguage, now, userId]
      );
      await tx.execute(
        `UPDATE worker_profiles
         SET location_name = $1, latitude = $2, longitude = $3, location_consent = $4,
             skills = $5, expected_daily_wage = $6, availability = $7,
             profile_completion = $8, updated_at = $9
         WHERE user_id = $10`,
        [
          body.locationName,
          consent ? body.latitude ?? null : null,
          consent ? body.longitude ?? null : null,
          consent,
          JSON.stringify(body.skills),
          body.expectedDailyWage,
          body.availability,
          completion,
          now,
          userId,
        ]
      );
      await logAudit(tx, {
        actorId: userId,
        action: 'update_worker_profile',
        entityType: 'worker_profile',
        entityId: userId,
      });
    });

    res.json({
      message: 'Worker profile updated successfully.',
      user: { ...req.user!, fullName: body.fullName, preferredLanguage: body.preferredLanguage },
      workerProfile: {
        userId,
        locationName: body.locationName,
        latitude: consent ? body.latitude ?? null : null,
        longitude: consent ? body.longitude ?? null : null,
        locationConsent: consent,
        skills: body.skills,
        expectedDailyWage: body.expectedDailyWage,
        availability: body.availability,
        profileCompletion: completion,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/worker/availability', requireWorker, validateBody(availabilitySchema), async (req, res, next) => {
  try {
    const { availability } = req.body as z.infer<typeof availabilitySchema>;
    const db = getDb();
    await db.execute(
      'UPDATE worker_profiles SET availability = $1, updated_at = $2 WHERE user_id = $3',
      [availability, new Date().toISOString(), req.user!.id]
    );
    res.json({ message: 'Availability updated.', availability });
  } catch (err) {
    next(err);
  }
});

router.get('/employer', requireEmployer, async (req, res, next) => {
  try {
    const db = getDb();
    const ep = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM employer_profiles WHERE user_id = $1',
      [req.user!.id]
    );
    if (!ep) {
      res.status(404).json({ error: 'Employer profile not found.' });
      return;
    }

    const verifications = await db.query<Record<string, unknown>>(
      'SELECT id, document_type, reference_note, status, reviewed_by, reviewed_at, created_at FROM verification_records WHERE employer_id = $1 ORDER BY created_at DESC',
      [req.user!.id]
    );

    res.json({
      user: req.user,
      employerProfile: {
        userId: Number(ep.user_id),
        employerName: String(ep.employer_name || ''),
        employerType: String(ep.employer_type || 'individual'),
        location: String(ep.location || ''),
        verificationStatus: String(ep.verification_status || 'unverified'),
        contactInformation: String(ep.contact_information || ''),
        averageRating: Number(ep.average_rating || 0),
        reviewCount: Number(ep.review_count || 0),
      },
      verificationRecords: verifications.map((v) => ({
        id: Number(v.id),
        documentType: String(v.document_type),
        referenceNote: String(v.reference_note),
        status: String(v.status),
        reviewedBy: v.reviewed_by ? String(v.reviewed_by) : null,
        reviewedAt: v.reviewed_at ? String(v.reviewed_at) : null,
        createdAt: String(v.created_at),
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.put('/employer', requireEmployer, validateBody(updateEmployerProfileSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof updateEmployerProfileSchema>;
    const userId = req.user!.id;
    const now = new Date().toISOString();
    const db = getDb();

    await db.transaction(async (tx) => {
      await tx.execute(
        'UPDATE users SET full_name = $1, preferred_language = $2, updated_at = $3 WHERE id = $4',
        [body.fullName, body.preferredLanguage, now, userId]
      );
      // Note: verification_status is intentionally NOT updatable via profile edit
      await tx.execute(
        `UPDATE employer_profiles
         SET employer_name = $1, employer_type = $2, location = $3, contact_information = $4, updated_at = $5
         WHERE user_id = $6`,
        [body.employerName, body.employerType, body.location, body.contactInformation, now, userId]
      );
      await logAudit(tx, {
        actorId: userId,
        action: 'update_employer_profile',
        entityType: 'employer_profile',
        entityId: userId,
      });
    });

    const updated = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM employer_profiles WHERE user_id = $1',
      [userId]
    );

    res.json({
      message: 'Employer profile updated successfully.',
      user: { ...req.user!, fullName: body.fullName, preferredLanguage: body.preferredLanguage },
      employerProfile: {
        userId,
        employerName: body.employerName,
        employerType: body.employerType,
        location: body.location,
        verificationStatus: String(updated?.verification_status || 'unverified'),
        contactInformation: body.contactInformation,
        averageRating: Number(updated?.average_rating || 0),
        reviewCount: Number(updated?.review_count || 0),
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/employer/verification-request',
  requireEmployer,
  validateBody(verificationRequestSchema),
  async (req, res, next) => {
    try {
      const body = req.body as z.infer<typeof verificationRequestSchema>;
      const userId = req.user!.id;
      const db = getDb();

      const profile = await db.queryOne<{ verification_status: string }>(
        'SELECT verification_status FROM employer_profiles WHERE user_id = $1',
        [userId]
      );
      if (!profile) {
        res.status(404).json({ error: 'Employer profile not found.' });
        return;
      }
      if (profile.verification_status === 'verified') {
        res.status(400).json({ error: 'Your employer account is already verified.' });
        return;
      }
      if (profile.verification_status === 'pending') {
        res.status(400).json({ error: 'A verification request is already pending review.' });
        return;
      }

      const recordId = await db.transaction(async (tx) => {
        const id = await insertAndGetId(
          tx,
          `INSERT INTO verification_records (employer_id, document_type, reference_note, status)
           VALUES ($1, $2, $3, 'pending')`,
          [userId, body.documentType, body.referenceNote]
        );
        await tx.execute(
          `UPDATE employer_profiles SET verification_status = 'pending', updated_at = $1 WHERE user_id = $2`,
          [new Date().toISOString(), userId]
        );
        await logAudit(tx, {
          actorId: userId,
          action: 'submit_verification_request',
          entityType: 'verification_record',
          entityId: id,
        });
        return id;
      });

      res.status(201).json({
        message: 'Verification request submitted. Status is now pending review.',
        verificationStatus: 'pending',
        recordId,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Authorized verifier-only endpoint (requires X-Verifier-Key matching VERIFIER_SECRET)
router.post(
  '/employer/:employerId/verify',
  validateBody(verifyDecisionSchema),
  async (req, res, next) => {
    try {
      if (!config.verifierSecret) {
        res.status(503).json({ error: 'Employer verification endpoint is not configured on this server.' });
        return;
      }
      const verifierKey = req.headers['x-verifier-key'];
      if (typeof verifierKey !== 'string' || verifierKey !== config.verifierSecret) {
        res.status(403).json({ error: 'Unauthorized: valid verifier credentials required.' });
        return;
      }

      const employerId = Number(req.params.employerId);
      if (!Number.isInteger(employerId) || employerId <= 0) {
        res.status(400).json({ error: 'Invalid employer ID.' });
        return;
      }

      const body = req.body as z.infer<typeof verifyDecisionSchema>;
      const db = getDb();

      const target = await db.queryOne<{ user_id: number; is_demo: number | boolean }>(
        `SELECT ep.user_id, u.is_demo
         FROM employer_profiles ep
         JOIN users u ON u.id = ep.user_id
         WHERE ep.user_id = $1`,
        [employerId]
      );

      if (!target) {
        res.status(404).json({ error: 'Employer profile not found.' });
        return;
      }
      if (toBool(target.is_demo) && body.status === 'verified') {
        res.status(400).json({ error: 'Demo employer accounts cannot be marked genuinely verified.' });
        return;
      }

      const now = new Date().toISOString();
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE employer_profiles SET verification_status = $1, updated_at = $2 WHERE user_id = $3`,
          [body.status, now, employerId]
        );
        await tx.execute(
          `UPDATE verification_records
           SET status = $1, reviewed_by = $2, reviewed_at = $3
           WHERE employer_id = $4 AND status = 'pending'`,
          [body.status, body.reviewedBy, now, employerId]
        );
        await createNotification(tx, {
          userId: employerId,
          type: 'verification_update',
          title: body.status === 'verified' ? 'Employer Account Verified' : 'Verification Update',
          message:
            body.status === 'verified'
              ? 'Your employer profile has been verified by WorkConnect.'
              : 'Your verification request needs updated details.',
        });
        await logAudit(tx, {
          actorId: null,
          action: `employer_verification_${body.status}`,
          entityType: 'employer_profile',
          entityId: employerId,
          details: { reviewedBy: body.reviewedBy },
        });
      });

      res.json({
        message: `Employer verification status updated to ${body.status}.`,
        employerId,
        verificationStatus: body.status,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
