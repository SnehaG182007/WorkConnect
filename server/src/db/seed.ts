import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDb, insertAndGetId } from './index.js';
import { runMigrations } from './migrate.js';

function hashDemoPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

interface DemoEmployerSeed {
  fullName: string;
  phone: string;
  employerName: string;
  employerType: 'individual' | 'business' | 'contractor';
  location: string;
  verificationStatus: 'unverified' | 'pending';
  contactInformation: string;
}

const DEMO_EMPLOYERS: DemoEmployerSeed[] = [
  {
    fullName: 'Demo Contractor A (Sample)',
    phone: '+919000000101',
    employerName: 'Namma Build Demo Works (Sample)',
    employerType: 'contractor',
    location: 'Whitefield, Bengaluru',
    verificationStatus: 'pending',
    contactInformation: 'DEMO CONTACT — NOT A REAL EMPLOYER (+91 90000 00101)',
  },
  {
    fullName: 'Demo Homeowner B (Sample)',
    phone: '+919000000102',
    employerName: 'Koramangala Residence (Sample)',
    employerType: 'individual',
    location: 'Koramangala, Bengaluru',
    verificationStatus: 'unverified',
    contactInformation: 'DEMO CONTACT — NOT A REAL EMPLOYER (+91 90000 00102)',
  },
  {
    fullName: 'Demo Facility Services C (Sample)',
    phone: '+919000000103',
    employerName: 'Bengaluru Care & Services Demo (Sample)',
    employerType: 'business',
    location: 'Indiranagar, Bengaluru',
    verificationStatus: 'pending',
    contactInformation: 'DEMO CONTACT — NOT A REAL EMPLOYER (+91 90000 00103)',
  },
];

interface DemoJobSeed {
  employerIdx: number;
  title: string;
  description: string;
  category: string;
  requiredSkills: string[];
  jobLocation: string;
  latitude: number;
  longitude: number;
  wageMin: number;
  wageMax: number;
  workingHours: string;
  workersRequired: number;
  daysAhead: number;
  duration: string;
  isUrgent: boolean;
}

const DEMO_JOBS: DemoJobSeed[] = [
  {
    employerIdx: 0,
    title: 'Mason & Cement Helper Needed',
    description: 'DEMO DATA — NOT A LIVE JOB. Assisting senior mason with brick wall plastering and material movement at a small residential site.',
    category: 'Construction',
    requiredSkills: ['Masonry', 'Cement Mixing', 'Site Helper'],
    jobLocation: 'Whitefield, Bengaluru',
    latitude: 12.9698,
    longitude: 77.75,
    wageMin: 800,
    wageMax: 950,
    workingHours: '8:30 AM - 5:30 PM',
    workersRequired: 3,
    daysAhead: 1,
    duration: '3 days',
    isUrgent: true,
  },
  {
    employerIdx: 1,
    title: '2BHK Interior Wall Painting',
    description: 'DEMO DATA — NOT A LIVE JOB. Primer and two-coat emulsion painting for living room and two bedrooms. Paint and rollers provided.',
    category: 'Painting',
    requiredSkills: ['Wall Painting', 'Putty Work', 'Primer'],
    jobLocation: 'Koramangala, Bengaluru',
    latitude: 12.9352,
    longitude: 77.6245,
    wageMin: 850,
    wageMax: 1000,
    workingHours: '9:00 AM - 6:00 PM',
    workersRequired: 2,
    daysAhead: 2,
    duration: '2 days',
    isUrgent: false,
  },
  {
    employerIdx: 1,
    title: 'Bathroom Tap & Pipeline Repair',
    description: 'DEMO DATA — NOT A LIVE JOB. Fix leaking kitchen sink pipe and replace two bathroom mixer taps.',
    category: 'Plumbing',
    requiredSkills: ['Pipe Fitting', 'Tap Repair', 'Plumbing'],
    jobLocation: 'HSR Layout, Bengaluru',
    latitude: 12.9121,
    longitude: 77.6446,
    wageMin: 900,
    wageMax: 1100,
    workingHours: '10:00 AM - 4:00 PM',
    workersRequired: 1,
    daysAhead: 1,
    duration: '1 day',
    isUrgent: true,
  },
  {
    employerIdx: 2,
    title: 'Switchboard & Ceiling Fan Installation',
    description: 'DEMO DATA — NOT A LIVE JOB. Install 3 ceiling fans and replace 2 modular switchboards in a small office space.',
    category: 'Electrical work',
    requiredSkills: ['Wiring', 'Fan Installation', 'Switchboard Repair'],
    jobLocation: 'Indiranagar, Bengaluru',
    latitude: 12.9784,
    longitude: 77.6408,
    wageMin: 950,
    wageMax: 1200,
    workingHours: '9:30 AM - 5:30 PM',
    workersRequired: 1,
    daysAhead: 2,
    duration: '1 day',
    isUrgent: false,
  },
  {
    employerIdx: 0,
    title: 'Nursery Garden Clearing & Planting',
    description: 'DEMO DATA — NOT A LIVE JOB. Weeding, soil preparation, and sapling planting for a community farm plot.',
    category: 'Farming',
    requiredSkills: ['Gardening', 'Soil Prep', 'Planting'],
    jobLocation: 'Yelahanka, Bengaluru',
    latitude: 13.1007,
    longitude: 77.5963,
    wageMin: 650,
    wageMax: 750,
    workingHours: '7:00 AM - 3:00 PM',
    workersRequired: 4,
    daysAhead: 3,
    duration: '2 days',
    isUrgent: false,
  },
  {
    employerIdx: 2,
    title: 'Deep Cleaning for Office Floor',
    description: 'DEMO DATA — NOT A LIVE JOB. Floor scrubbing, glass wiping, and restroom sanitization before store opening.',
    category: 'Cleaning',
    requiredSkills: ['Deep Cleaning', 'Floor Mopping', 'Sanitization'],
    jobLocation: 'Jayanagar, Bengaluru',
    latitude: 12.9308,
    longitude: 77.5838,
    wageMin: 650,
    wageMax: 800,
    workingHours: '8:00 AM - 4:00 PM',
    workersRequired: 3,
    daysAhead: 1,
    duration: '1 day',
    isUrgent: true,
  },
  {
    employerIdx: 2,
    title: 'Temporary Tempo Delivery Driver',
    description: 'DEMO DATA — NOT A LIVE JOB. Local Bengaluru hardware delivery trips. Valid LMV driving license required.',
    category: 'Driving',
    requiredSkills: ['Driving', 'LMV License', 'Local Delivery'],
    jobLocation: 'Yeshwanthpur, Bengaluru',
    latitude: 13.025,
    longitude: 77.534,
    wageMin: 900,
    wageMax: 1100,
    workingHours: '8:00 AM - 6:00 PM',
    workersRequired: 1,
    daysAhead: 1,
    duration: '5 days',
    isUrgent: true,
  },
  {
    employerIdx: 1,
    title: 'Family Event Assistant Cook',
    description: 'DEMO DATA — NOT A LIVE JOB. Prepare South Indian breakfast and lunch for 35 guests at a home function.',
    category: 'Cooking',
    requiredSkills: ['South Indian Cooking', 'Vegetable Cutting', 'Kitchen Helper'],
    jobLocation: 'Rajajinagar, Bengaluru',
    latitude: 12.9982,
    longitude: 77.553,
    wageMin: 850,
    wageMax: 1050,
    workingHours: '6:30 AM - 2:30 PM',
    workersRequired: 2,
    daysAhead: 4,
    duration: '1 day',
    isUrgent: false,
  },
  {
    employerIdx: 1,
    title: 'Elderly Home Housekeeping Support',
    description: 'DEMO DATA — NOT A LIVE JOB. Daily sweeping, utensil washing, laundry folding, and room tidying.',
    category: 'Housekeeping',
    requiredSkills: ['Housekeeping', 'Sweeping', 'Laundry'],
    jobLocation: 'Electronic City, Bengaluru',
    latitude: 12.8399,
    longitude: 77.677,
    wageMin: 600,
    wageMax: 750,
    workingHours: '9:00 AM - 4:00 PM',
    workersRequired: 1,
    daysAhead: 2,
    duration: '3 days',
    isUrgent: false,
  },
];

export async function seedDemoData(): Promise<void> {
  const db = getDb();
  const existingDemoJobs = await db.queryOne<{ cnt: number | string }>(
    'SELECT COUNT(*) as cnt FROM jobs WHERE is_demo = $1',
    [true]
  );

  if (Number(existingDemoJobs?.cnt ?? 0) > 0) {
    const today = new Date().toISOString().slice(0, 10);
    for (const job of DEMO_JOBS) {
      await db.execute(
        `UPDATE jobs SET job_date = $1 WHERE is_demo = $2 AND title = $3 AND job_date < $4`,
        [futureDate(job.daysAhead), true, job.title, today]
      );
    }
    return;
  }

  const demoPasswordHash = hashDemoPassword('DemoOnly!Pass123');
  const employerIds: number[] = [];

  for (const emp of DEMO_EMPLOYERS) {
    const existing = await db.queryOne<{ id: number }>(
      'SELECT id FROM users WHERE phone_number = $1',
      [emp.phone]
    );
    let userId: number;
    if (existing) {
      userId = existing.id;
    } else {
      userId = await insertAndGetId(
        db,
        `INSERT INTO users (full_name, phone_number, role, preferred_language, password_hash, is_demo)
         VALUES ($1, $2, 'employer', 'en', $3, $4)`,
        [emp.fullName, emp.phone, demoPasswordHash, true]
      );
      await db.execute(
        `INSERT INTO employer_profiles (user_id, employer_name, employer_type, location, verification_status, contact_information)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, emp.employerName, emp.employerType, emp.location, emp.verificationStatus, emp.contactInformation]
      );
    }
    employerIds.push(userId);
  }

  for (const job of DEMO_JOBS) {
    const employerId = employerIds[job.employerIdx];
    await insertAndGetId(
      db,
      `INSERT INTO jobs (
        employer_id, title, description, category, required_skills,
        job_location, latitude, longitude, daily_wage_min, daily_wage_max,
        working_hours, workers_required, job_date, duration, is_urgent, status, is_demo
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, 'open', $16)`,
      [
        employerId,
        job.title,
        job.description,
        job.category,
        JSON.stringify(job.requiredSkills),
        job.jobLocation,
        job.latitude,
        job.longitude,
        job.wageMin,
        job.wageMax,
        job.workingHours,
        job.workersRequired,
        futureDate(job.daysAhead),
        job.duration,
        job.isUrgent,
        true,
      ]
    );
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectRun) {
  runMigrations()
    .then(() => seedDemoData())
    .then(() => {
      console.log('Demo seed completed.');
      process.exit(0);
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
