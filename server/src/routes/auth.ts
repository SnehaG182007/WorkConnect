import { Router, type Response } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
import { getDb, insertAndGetId, parseJsonArray, toBool } from '../db/index.js';
import { requireAuth, SESSION_COOKIE_NAME, type AuthUser } from '../middleware/auth.js';
import { createRateLimiter } from '../middleware/rateLimit.js';
import { validateBody } from '../middleware/validate.js';
import { logAudit } from '../services/audit.js';
import {
  calculateProfileCompletion,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  normalizePhoneNumber,
  verifyPassword,
} from '../utils/security.js';

const router = Router();
const authLimiter = createRateLimiter({ name: 'auth', windowMs: 15 * 60 * 1000, max: 30 });

const phoneSchema = z
  .string()
  .trim()
  .min(10, 'Enter a valid 10-digit Indian mobile number.')
  .refine((val) => normalizePhoneNumber(val) !== null, {
    message: 'Enter a valid 10-digit Indian mobile number (starting with 6–9).',
  });

const workerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  phoneNumber: phoneSchema,
  password: z.string().min(6, 'Password/PIN must be at least 6 characters.').max(100),
  preferredLanguage: z.enum(['en', 'kn']).default('en'),
  locationName: z.string().trim().min(2, 'Please enter or choose your location.').max(150),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationConsent: z.boolean().optional().default(false),
  skills: z.array(z.string().trim().min(1).max(50)).min(1, 'Select or enter at least one skill.').max(20),
  expectedDailyWage: z.coerce
    .number()
    .int('Expected daily wage must be a whole number.')
    .min(100, 'Expected daily wage must be at least ₹100.')
    .max(25000, 'Expected daily wage seems too high.'),
  availability: z.enum(['available_now', 'weekdays', 'weekends', 'unavailable']).default('available_now'),
});

const employerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(100),
  phoneNumber: phoneSchema,
  email: z
    .string()
    .trim()
    .email('Enter a valid email address.')
    .optional()
    .or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(100),
  preferredLanguage: z.enum(['en', 'kn']).default('en'),
  employerName: z.string().trim().min(2, 'Business or employer name is required.').max(120),
  employerType: z.enum(['individual', 'business', 'contractor']).default('individual'),
  location: z.string().trim().min(2, 'Address / locality is required.').max(200),
  contactInformation: z.string().trim().min(5, 'Contact details are required for accepted workers.').max(250),
});

const loginSchema = z.object({
  phoneNumber: phoneSchema,
  password: z.string().min(1, 'Password is required.'),
});

const activateWorkerSchema = z.object({
  locationName: z.string().trim().min(2, 'Location is required.').max(150),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  locationConsent: z.boolean().optional().default(false),
  skills: z.array(z.string().trim().min(1).max(50)).min(1, 'Select at least one skill.').max(20),
  expectedDailyWage: z.coerce.number().int().min(100).max(25000),
  availability: z.enum(['available_now', 'weekdays', 'weekends', 'unavailable']).default('available_now'),
});

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.nodeEnv === 'production',
    maxAge: config.sessionTtlDays * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

async function createSessionForUser(userId: number): Promise<string> {
  const db = getDb();
  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + config.sessionTtlDays * 24 * 60 * 60 * 1000).toISOString();
  await insertAndGetId(
    db,
    'INSERT INTO sessions (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
    [userId, tokenHash, expiresAt]
  );
  return token;
}

async function loadProfilesForUser(user: AuthUser) {
  const db = getDb();
  let workerProfile = null;
  let employerProfile = null;

  if (user.role === 'worker' || user.role === 'both') {
    const wp = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM worker_profiles WHERE user_id = $1',
      [user.id]
    );
    if (wp) {
      workerProfile = {
        userId: Number(wp.user_id),
        locationName: String(wp.location_name || ''),
        latitude: wp.latitude !== null && wp.latitude !== undefined ? Number(wp.latitude) : null,
        longitude: wp.longitude !== null && wp.longitude !== undefined ? Number(wp.longitude) : null,
        locationConsent: toBool(wp.location_consent),
        skills: parseJsonArray(wp.skills),
        expectedDailyWage:
          wp.expected_daily_wage !== null && wp.expected_daily_wage !== undefined
            ? Number(wp.expected_daily_wage)
            : null,
        availability: String(wp.availability || 'available_now'),
        profileCompletion: Number(wp.profile_completion || 0),
        averageRating: Number(wp.average_rating || 0),
        reviewCount: Number(wp.review_count || 0),
      };
    }
  }

  if (user.role === 'employer' || user.role === 'both') {
    const ep = await db.queryOne<Record<string, unknown>>(
      'SELECT * FROM employer_profiles WHERE user_id = $1',
      [user.id]
    );
    if (ep) {
      employerProfile = {
        userId: Number(ep.user_id),
        employerName: String(ep.employer_name || ''),
        employerType: String(ep.employer_type || 'individual'),
        location: String(ep.location || ''),
        verificationStatus: String(ep.verification_status || 'unverified'),
        contactInformation: String(ep.contact_information || ''),
        averageRating: Number(ep.average_rating || 0),
        reviewCount: Number(ep.review_count || 0),
      };
    }
  }

  return { workerProfile, employerProfile };
}

router.post('/register/worker', authLimiter, validateBody(workerRegisterSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof workerRegisterSchema>;
    const normalizedPhone = normalizePhoneNumber(body.phoneNumber);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Invalid phone number.' });
      return;
    }

    const db = getDb();
    const existing = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );
    if (existing) {
      res.status(409).json({ error: 'An account with this phone number already exists. Please log in.' });
      return;
    }

    const passwordHash = hashPassword(body.password);
    const consent = Boolean(body.locationConsent && body.latitude != null && body.longitude != null);
    const completion = calculateProfileCompletion({
      fullName: body.fullName,
      phoneNumber: normalizedPhone,
      locationName: body.locationName,
      skills: body.skills,
      expectedDailyWage: body.expectedDailyWage,
      availability: body.availability,
      preferredLanguage: body.preferredLanguage,
    });

    const userId = await db.transaction(async (tx) => {
      const uid = await insertAndGetId(
        tx,
        `INSERT INTO users (full_name, phone_number, role, preferred_language, password_hash, is_demo)
         VALUES ($1, $2, 'worker', $3, $4, $5)`,
        [body.fullName, normalizedPhone, body.preferredLanguage, passwordHash, false]
      );
      await tx.execute(
        `INSERT INTO worker_profiles (
          user_id, location_name, latitude, longitude, location_consent,
          skills, expected_daily_wage, availability, profile_completion
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [
          uid,
          body.locationName,
          consent ? body.latitude ?? null : null,
          consent ? body.longitude ?? null : null,
          consent,
          JSON.stringify(body.skills),
          body.expectedDailyWage,
          body.availability,
          completion,
        ]
      );
      await logAudit(tx, {
        actorId: uid,
        action: 'register_worker',
        entityType: 'user',
        entityId: uid,
      });
      return uid;
    });

    const token = await createSessionForUser(userId);
    setSessionCookie(res, token);

    const user: AuthUser = {
      id: userId,
      fullName: body.fullName,
      phoneNumber: normalizedPhone,
      email: null,
      role: 'worker',
      preferredLanguage: body.preferredLanguage,
      isDemo: false,
    };
    const profiles = await loadProfilesForUser(user);

    res.status(201).json({
      message: 'Worker account created successfully.',
      token,
      user,
      ...profiles,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/register/employer', authLimiter, validateBody(employerRegisterSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof employerRegisterSchema>;
    const normalizedPhone = normalizePhoneNumber(body.phoneNumber);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Invalid phone number.' });
      return;
    }

    const db = getDb();
    const existingPhone = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE phone_number = $1',
      [normalizedPhone]
    );
    if (existingPhone) {
      res.status(409).json({ error: 'An account with this phone number already exists. Please log in.' });
      return;
    }

    const cleanEmail = body.email && body.email.trim() ? body.email.trim().toLowerCase() : null;
    if (cleanEmail) {
      const existingEmail = await db.queryOne<{ id: number }>(
        'SELECT id FROM users WHERE email = $1',
        [cleanEmail]
      );
      if (existingEmail) {
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }
    }

    const passwordHash = hashPassword(body.password);

    const userId = await db.transaction(async (tx) => {
      const uid = await insertAndGetId(
        tx,
        `INSERT INTO users (full_name, phone_number, email, role, preferred_language, password_hash, is_demo)
         VALUES ($1, $2, $3, 'employer', $4, $5, $6)`,
        [body.fullName, normalizedPhone, cleanEmail, body.preferredLanguage, passwordHash, false]
      );
      await tx.execute(
        `INSERT INTO employer_profiles (
          user_id, employer_name, employer_type, location, verification_status, contact_information
        ) VALUES ($1, $2, $3, $4, 'unverified', $5)`,
        [uid, body.employerName, body.employerType, body.location, body.contactInformation]
      );
      await logAudit(tx, {
        actorId: uid,
        action: 'register_employer',
        entityType: 'user',
        entityId: uid,
      });
      return uid;
    });

    const token = await createSessionForUser(userId);
    setSessionCookie(res, token);

    const user: AuthUser = {
      id: userId,
      fullName: body.fullName,
      phoneNumber: normalizedPhone,
      email: cleanEmail,
      role: 'employer',
      preferredLanguage: body.preferredLanguage,
      isDemo: false,
    };
    const profiles = await loadProfilesForUser(user);

    res.status(201).json({
      message: 'Employer account created successfully.',
      token,
      user,
      ...profiles,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', authLimiter, validateBody(loginSchema), async (req, res, next) => {
  try {
    const body = req.body as z.infer<typeof loginSchema>;
    const normalizedPhone = normalizePhoneNumber(body.phoneNumber);
    if (!normalizedPhone) {
      res.status(400).json({ error: 'Invalid phone number.' });
      return;
    }

    const db = getDb();
    const row = await db.queryOne<{
      id: number;
      full_name: string;
      phone_number: string;
      email: string | null;
      password_hash: string;
      role: 'worker' | 'employer' | 'both';
      preferred_language: 'en' | 'kn';
      is_demo: number | boolean;
    }>('SELECT * FROM users WHERE phone_number = $1', [normalizedPhone]);

    if (!row || !verifyPassword(body.password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid phone number or password.' });
      return;
    }

    const user: AuthUser = {
      id: Number(row.id),
      fullName: row.full_name,
      phoneNumber: row.phone_number,
      email: row.email,
      role: row.role,
      preferredLanguage: row.preferred_language,
      isDemo: toBool(row.is_demo),
    };

    const token = await createSessionForUser(user.id);
    setSessionCookie(res, token);
    const profiles = await loadProfilesForUser(user);

    res.json({
      message: 'Logged in successfully.',
      token,
      user,
      ...profiles,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    if (req.sessionTokenHash) {
      const db = getDb();
      await db.execute('DELETE FROM sessions WHERE token_hash = $1', [req.sessionTokenHash]);
    }
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
});

router.get('/me', async (req, res, next) => {
  try {
    if (!req.user) {
      res.json({ user: null, workerProfile: null, employerProfile: null });
      return;
    }
    const profiles = await loadProfilesForUser(req.user);
    res.json({
      user: req.user,
      ...profiles,
    });
  } catch (err) {
    next(err);
  }
});

router.patch(
  '/language',
  requireAuth,
  validateBody(z.object({ preferredLanguage: z.enum(['en', 'kn']) })),
  async (req, res, next) => {
    try {
      const { preferredLanguage } = req.body as { preferredLanguage: 'en' | 'kn' };
      const db = getDb();
      await db.execute(
        'UPDATE users SET preferred_language = $1, updated_at = $2 WHERE id = $3',
        [preferredLanguage, new Date().toISOString(), req.user!.id]
      );
      res.json({ preferredLanguage });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/activate-worker-profile',
  requireAuth,
  validateBody(activateWorkerSchema),
  async (req, res, next) => {
    try {
      const user = req.user!;
      if (user.role === 'worker' || user.role === 'both') {
        res.status(400).json({ error: 'Worker profile is already active on this account.' });
        return;
      }

      const body = req.body as z.infer<typeof activateWorkerSchema>;
      const consent = Boolean(body.locationConsent && body.latitude != null && body.longitude != null);
      const completion = calculateProfileCompletion({
        fullName: user.fullName,
        phoneNumber: user.phoneNumber,
        locationName: body.locationName,
        skills: body.skills,
        expectedDailyWage: body.expectedDailyWage,
        availability: body.availability,
        preferredLanguage: user.preferredLanguage,
      });

      const db = getDb();
      await db.transaction(async (tx) => {
        await tx.execute(
          `UPDATE users SET role = 'both', updated_at = $1 WHERE id = $2`,
          [new Date().toISOString(), user.id]
        );
        await tx.execute(
          `INSERT INTO worker_profiles (
            user_id, location_name, latitude, longitude, location_consent,
            skills, expected_daily_wage, availability, profile_completion
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          [
            user.id,
            body.locationName,
            consent ? body.latitude ?? null : null,
            consent ? body.longitude ?? null : null,
            consent,
            JSON.stringify(body.skills),
            body.expectedDailyWage,
            body.availability,
            completion,
          ]
        );
        await logAudit(tx, {
          actorId: user.id,
          action: 'activate_worker_profile',
          entityType: 'user',
          entityId: user.id,
        });
      });

      const updatedUser: AuthUser = { ...user, role: 'both' };
      const profiles = await loadProfilesForUser(updatedUser);
      res.status(201).json({
        message: 'Separate worker profile activated successfully.',
        user: updatedUser,
        ...profiles,
      });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
