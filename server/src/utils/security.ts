import crypto from 'node:crypto';

export function normalizePhoneNumber(raw: string): string | null {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  const match = cleaned.match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
  if (!match) return null;
  return `+91${match[1]}`;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function calculateProfileCompletion(fields: {
  fullName?: string;
  phoneNumber?: string;
  locationName?: string;
  skills?: string[];
  expectedDailyWage?: number | null;
  availability?: string;
  preferredLanguage?: string;
}): number {
  let score = 0;
  if (fields.fullName && fields.fullName.trim().length >= 2) score += 15;
  if (fields.phoneNumber && fields.phoneNumber.trim().length >= 10) score += 15;
  if (fields.locationName && fields.locationName.trim().length >= 2) score += 20;
  if (Array.isArray(fields.skills) && fields.skills.length > 0) score += 25;
  if (typeof fields.expectedDailyWage === 'number' && fields.expectedDailyWage > 0) score += 15;
  if (fields.availability && fields.availability.trim().length > 0) score += 5;
  if (fields.preferredLanguage && (fields.preferredLanguage === 'en' || fields.preferredLanguage === 'kn')) score += 5;
  return Math.min(100, score);
}
