import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';

process.env.NODE_ENV = 'test';
const testDbFile = path.join(os.tmpdir(), `workconnect-test-${Date.now()}.db`);
process.env.DB_CLIENT = 'sqlite';
process.env.SQLITE_PATH = testDbFile;

import { createApp } from '../app.js';
import { config } from '../config.js';
import { closeDb, getDb, initDb } from '../db/index.js';
import { runMigrations } from '../db/migrate.js';
import { seedDemoData } from '../db/seed.js';
import { computeJobMatch } from '../services/matching.js';

let baseUrl = '';
let server: ReturnType<ReturnType<typeof createApp>['listen']>;

async function api(
  urlPath: string,
  options: { method?: string; body?: unknown; token?: string; headers?: Record<string, string> } = {}
) {
  const headers: Record<string, string> = {
    ...(options.headers || {}),
  };
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers['Authorization'] = `Bearer ${options.token}`;
  }
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
}

describe('WorkConnect End-to-End API & Security Suite', () => {
  before(async () => {
    initDb(testDbFile);
    await runMigrations();
    await seedDemoData();

    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address() as AddressInfo;
        baseUrl = `http://127.0.0.1:${addr.port}/api`;
        resolve();
      });
    });
  });

  after(async () => {
    server.closeAllConnections?.();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDb();
    for (const suffix of ['', '-wal', '-shm']) {
      const f = `${testDbFile}${suffix}`;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  });

  let workerToken = '';
  let workerId = 0;
  let employerAToken = '';
  let employerAId = 0;
  let employerBToken = '';
  let postedJobId = 0;
  let applicationId = 0;

  it('1. Worker can register, log in, and update profile', async () => {
    const reg = await api('/auth/register/worker', {
      method: 'POST',
      body: {
        fullName: 'Ramesh Gowda',
        phoneNumber: '9876500001',
        password: 'password123',
        preferredLanguage: 'kn',
        locationName: 'Whitefield, Bengaluru',
        latitude: 12.9698,
        longitude: 77.75,
        locationConsent: true,
        skills: ['Masonry', 'Painting'],
        expectedDailyWage: 850,
        availability: 'available_now',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    workerId = reg.data.user.id;

    // Login again with same phone
    const login = await api('/auth/login', {
      method: 'POST',
      body: { phoneNumber: '+919876500001', password: 'password123' },
    });
    assert.equal(login.status, 200);
    workerToken = login.data.token;
    assert.equal(login.data.user.preferredLanguage, 'kn');

    // Update worker profile
    const update = await api('/profiles/worker', {
      method: 'PUT',
      token: workerToken,
      body: {
        fullName: 'Ramesh Gowda K',
        preferredLanguage: 'en',
        locationName: 'Whitefield, Bengaluru',
        latitude: 12.9698,
        longitude: 77.75,
        locationConsent: true,
        skills: ['Masonry', 'Wall Painting', 'Cement Mixing'],
        expectedDailyWage: 900,
        availability: 'available_now',
      },
    });
    assert.equal(update.status, 200);
    assert.equal(update.data.workerProfile.expectedDailyWage, 900);
    assert.equal(update.data.workerProfile.profileCompletion, 100);
  });

  it('2. Employer can register, log in, and post a job that persists across new logins', async () => {
    const regA = await api('/auth/register/employer', {
      method: 'POST',
      body: {
        fullName: 'Anitha Rao',
        phoneNumber: '9876500002',
        email: 'anitha@example.com',
        password: 'password123',
        preferredLanguage: 'en',
        employerName: 'Rao Builders',
        employerType: 'contractor',
        location: 'Whitefield, Bengaluru',
        contactInformation: 'Call +91 9876500002 at Site Gate 2',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(regA.data.employerProfile.verificationStatus, 'unverified');
    employerAId = regA.data.user.id;
    employerAToken = regA.data.token;

    // Register second employer B for isolation tests
    const regB = await api('/auth/register/employer', {
      method: 'POST',
      body: {
        fullName: 'Suresh Shetty',
        phoneNumber: '9876500003',
        password: 'password123',
        preferredLanguage: 'en',
        employerName: 'Shetty Home',
        employerType: 'individual',
        location: 'Koramangala, Bengaluru',
        contactInformation: 'Call +91 9876500003',
      },
    });
    assert.equal(regB.status, 201);
    employerBToken = regB.data.token;

    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const post = await api('/jobs', {
      method: 'POST',
      token: employerAToken,
      body: {
        title: 'Whitefield Plastering & Painting',
        description: 'Need experienced mason and painter for boundary wall.',
        category: 'Construction',
        requiredSkills: ['Masonry', 'Wall Painting'],
        jobLocation: 'Whitefield, Bengaluru',
        latitude: 12.9698,
        longitude: 77.75,
        dailyWageMin: 900,
        dailyWageMax: 1050,
        workingHours: '8:30 AM - 5:30 PM',
        workersRequired: 1,
        jobDate: tomorrow,
        duration: '2 days',
        isUrgent: true,
      },
    });
    assert.equal(post.status, 201);
    postedJobId = post.data.jobId;

    // Fresh login still sees the posted job
    const relogin = await api('/auth/login', {
      method: 'POST',
      body: { phoneNumber: '9876500002', password: 'password123' },
    });
    assert.equal(relogin.status, 200);
    const mine = await api('/jobs/employer/mine', { token: relogin.data.token });
    assert.equal(mine.status, 200);
    assert.ok(mine.data.jobs.some((j: { id: number }) => j.id === postedJobId));
  });

  it('3. Role enforcement: workers cannot post jobs; employer-only accounts cannot apply', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    const workerPost = await api('/jobs', {
      method: 'POST',
      token: workerToken,
      body: {
        title: 'Unauthorized Job',
        description: 'Should be rejected by backend',
        category: 'Painting',
        requiredSkills: ['Painting'],
        jobLocation: 'Whitefield, Bengaluru',
        dailyWageMin: 700,
        dailyWageMax: 800,
        workingHours: '9 AM - 5 PM',
        workersRequired: 1,
        jobDate: tomorrow,
        duration: '1 day',
        isUrgent: false,
      },
    });
    assert.equal(workerPost.status, 403);

    const empApply = await api('/applications', {
      method: 'POST',
      token: employerBToken,
      body: { jobId: postedJobId },
    });
    assert.equal(empApply.status, 403);
  });

  it('4. Sample data is clearly marked as demo; search & filtering work', async () => {
    const searchRes = await api('/jobs?category=Plumbing&urgent=true');
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.data.jobs.length >= 1);
    for (const job of searchRes.data.jobs) {
      assert.equal(job.isDemo, true);
      assert.ok(job.description.includes('DEMO DATA'));
      assert.equal(job.employerContactInformation, undefined);
    }

    const liveSearch = await api('/jobs?q=Plastering&includeDemo=false', { token: workerToken });
    assert.equal(liveSearch.status, 200);
    assert.equal(liveSearch.data.jobs.length, 1);
    assert.equal(liveSearch.data.jobs[0].id, postedJobId);
    assert.equal(liveSearch.data.jobs[0].isDemo, false);
    assert.ok(liveSearch.data.jobs[0].match.matchScore >= 85);
  });

  it('5. Employer contact info is hidden before acceptance; duplicate applications rejected', async () => {
    const beforeDetail = await api(`/jobs/${postedJobId}`, { token: workerToken });
    assert.equal(beforeDetail.status, 200);
    assert.equal(beforeDetail.data.job.employerContactInformation, null);

    const apply1 = await api('/applications', {
      method: 'POST',
      token: workerToken,
      body: { jobId: postedJobId, workerNote: 'Ready tomorrow morning' },
    });
    assert.equal(apply1.status, 201);
    applicationId = apply1.data.applicationId;

    // Duplicate application rejected
    const apply2 = await api('/applications', {
      method: 'POST',
      token: workerToken,
      body: { jobId: postedJobId },
    });
    assert.equal(apply2.status, 409);

    // Still hidden while pending
    const pendingApps = await api('/applications/mine', { token: workerToken });
    const appRow = pendingApps.data.applications.find((a: { id: number }) => a.id === applicationId);
    assert.equal(appRow.applicationStatus, 'pending');
    assert.equal(appRow.employerContactInformation, null);
  });

  it('6. Unauthorized employer cannot access or manage another employer job/applicants', async () => {
    const otherApplicants = await api(`/applications/job/${postedJobId}`, { token: employerBToken });
    assert.equal(otherApplicants.status, 403);

    const otherAccept = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: employerBToken,
      body: { status: 'accepted' },
    });
    assert.equal(otherAccept.status, 403);

    const otherClose = await api(`/jobs/${postedJobId}/status`, {
      method: 'PATCH',
      token: employerBToken,
      body: { status: 'closed' },
    });
    assert.equal(otherClose.status, 403);
  });

  it('7. Employer accepts applicant -> contact revealed & worker limit enforced', async () => {
    // Before acceptance, worker phone is hidden from employer
    const beforeList = await api(`/applications/job/${postedJobId}`, { token: employerAToken });
    assert.equal(beforeList.status, 200);
    assert.equal(beforeList.data.applicants[0].worker.phoneNumber, null);

    const accept = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: employerAToken,
      body: { status: 'accepted' },
    });
    assert.equal(accept.status, 200);

    // Contact revealed to accepted worker
    const afterDetail = await api(`/jobs/${postedJobId}`, { token: workerToken });
    assert.equal(afterDetail.data.job.employerContactInformation, 'Call +91 9876500002 at Site Gate 2');

    const afterApps = await api('/applications/mine', { token: workerToken });
    const acceptedRow = afterApps.data.applications.find((a: { id: number }) => a.id === applicationId);
    assert.equal(acceptedRow.applicationStatus, 'accepted');
    assert.equal(acceptedRow.employerContactInformation, 'Call +91 9876500002 at Site Gate 2');

    // Second worker cannot apply because workersRequired (1) is now filled
    const worker2 = await api('/auth/register/worker', {
      method: 'POST',
      body: {
        fullName: 'Second Worker',
        phoneNumber: '9876500004',
        password: 'password123',
        preferredLanguage: 'en',
        locationName: 'Whitefield, Bengaluru',
        skills: ['Masonry'],
        expectedDailyWage: 800,
        availability: 'available_now',
      },
    });
    const fullApply = await api('/applications', {
      method: 'POST',
      token: worker2.data.token,
      body: { jobId: postedJobId },
    });
    assert.equal(fullApply.status, 409);
  });

  it('8. Reviews allowed only after completion, duplicate blocked, ratings updated', async () => {
    // Cannot review before completion
    const earlyReview = await api('/reviews', {
      method: 'POST',
      token: workerToken,
      body: { jobId: postedJobId, revieweeId: employerAId, rating: 5, comment: 'Too early' },
    });
    assert.equal(earlyReview.status, 403);

    // Mark completed by employer
    const complete = await api(`/applications/${applicationId}/status`, {
      method: 'PATCH',
      token: employerAToken,
      body: { status: 'completed' },
    });
    assert.equal(complete.status, 200);

    // Worker reviews employer
    const wRev = await api('/reviews', {
      method: 'POST',
      token: workerToken,
      body: { jobId: postedJobId, revieweeId: employerAId, rating: 5, comment: 'Paid on time!' },
    });
    assert.equal(wRev.status, 201);

    // Duplicate review rejected
    const dupRev = await api('/reviews', {
      method: 'POST',
      token: workerToken,
      body: { jobId: postedJobId, revieweeId: employerAId, rating: 4 },
    });
    assert.equal(dupRev.status, 409);

    // Employer reviews worker
    const eRev = await api('/reviews', {
      method: 'POST',
      token: employerAToken,
      body: { jobId: postedJobId, revieweeId: workerId, rating: 4, comment: 'Good work' },
    });
    assert.equal(eRev.status, 201);

    const wp = await api('/profiles/worker', { token: workerToken });
    assert.equal(wp.data.workerProfile.averageRating, 4);
    assert.equal(wp.data.workerProfile.reviewCount, 1);
  });

  it('9. Employer verification cannot be self-approved; requires verifier credentials', async () => {
    const reqVer = await api('/profiles/employer/verification-request', {
      method: 'POST',
      token: employerAToken,
      body: { documentType: 'local_business_ref', referenceNote: 'Udyam ending 9921' },
    });
    assert.equal(reqVer.status, 201);
    assert.equal(reqVer.data.verificationStatus, 'pending');

    // Unauthorized verification attempt rejected
    const badVerify = await api(`/profiles/employer/${employerAId}/verify`, {
      method: 'POST',
      token: employerAToken,
      body: { status: 'verified' },
    });
    assert.equal(badVerify.status, 403);

    // Authorized verifier succeeds
    const goodVerify = await api(`/profiles/employer/${employerAId}/verify`, {
      method: 'POST',
      headers: { 'X-Verifier-Key': config.verifierSecret },
      body: { status: 'verified', reviewedBy: 'Verifier Admin' },
    });
    assert.equal(goodVerify.status, 200);
    assert.equal(goodVerify.data.verificationStatus, 'verified');
  });

  it('10. Smart Job Matching computes deterministic explainable scores & handles missing data', () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);

    const exactMatch = computeJobMatch(
      {
        locationName: 'Whitefield, Bengaluru',
        latitude: 12.9698,
        longitude: 77.75,
        locationConsent: true,
        skills: ['Masonry', 'Painting'],
        expectedDailyWage: 800,
        availability: 'available_now',
      },
      {
        requiredSkills: ['Masonry', 'Painting'],
        category: 'Construction',
        jobLocation: 'Whitefield, Bengaluru',
        latitude: 12.9698,
        longitude: 77.75,
        dailyWageMin: 800,
        dailyWageMax: 950,
        jobDate: tomorrow,
      }
    );
    assert.equal(exactMatch.matchScore, 100);
    assert.equal(exactMatch.distanceType, 'exact');
    assert.equal(exactMatch.distanceKm, 0);

    const missingDataMatch = computeJobMatch(
      {
        locationName: '',
        latitude: null,
        longitude: null,
        locationConsent: false,
        skills: ['Driving'],
        expectedDailyWage: null,
        availability: 'available_now',
      },
      {
        requiredSkills: ['Plumbing'],
        category: 'Plumbing',
        jobLocation: 'HSR Layout, Bengaluru',
        latitude: 12.9121,
        longitude: 77.6446,
        dailyWageMin: 900,
        dailyWageMax: 1000,
        jobDate: tomorrow,
      }
    );
    assert.equal(missingDataMatch.distanceType, 'unavailable');
    assert.equal(missingDataMatch.breakdown.distanceScore, 0);
    assert.equal(missingDataMatch.breakdown.wageScore, 0);
    assert.equal(missingDataMatch.breakdown.skillsScore, 0);
    assert.equal(missingDataMatch.breakdown.availabilityScore, 20);
  });

  it('11. seedDemoData automatically refreshes stale past demo job dates', async () => {
    const db = getDb();
    await db.execute(`UPDATE jobs SET job_date = '2020-01-01' WHERE is_demo = $1`, [true]);
    await seedDemoData();

    const today = new Date().toISOString().slice(0, 10);
    const jobsRes = await api('/jobs');
    assert.equal(jobsRes.status, 200);
    const demoJobs = jobsRes.data.jobs.filter((j: { isDemo: boolean }) => j.isDemo);
    assert.ok(demoJobs.length >= 9);
    for (const j of demoJobs) {
      assert.ok(j.jobDate >= today, `Expected demo job ${j.title} date (${j.jobDate}) >= ${today}`);
    }
  });
});
