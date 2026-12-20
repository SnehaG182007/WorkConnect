export interface WorkerMatchProfile {
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  locationConsent: boolean;
  skills: string[];
  expectedDailyWage: number | null;
  availability: 'available_now' | 'weekdays' | 'weekends' | 'unavailable';
}

export interface JobMatchInput {
  requiredSkills: string[];
  category: string;
  jobLocation: string;
  latitude: number | null;
  longitude: number | null;
  dailyWageMin: number;
  dailyWageMax: number;
  jobDate: string;
}

export interface MatchResult {
  matchScore: number;
  matchingSkills: string[];
  distanceKm: number | null;
  distanceType: 'exact' | 'approximate' | 'unavailable';
  distanceNote: string;
  breakdown: {
    skillsScore: number;
    distanceScore: number;
    availabilityScore: number;
    wageScore: number;
  };
  notes: string[];
}

function normalizeToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9\s]/g, '');
}

function hasValidCoordinates(lat: number | null | undefined, lon: number | null | undefined): boolean {
  return (
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180 &&
    !(lat === 0 && lon === 0)
  );
}

export function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export function computeJobMatch(worker: WorkerMatchProfile, job: JobMatchInput): MatchResult {
  const notes: string[] = [];

  // 1. Skills compatibility (40%)
  let skillsScore = 0;
  const matchingSkills: string[] = [];
  const workerSkillsNorm = worker.skills.map(normalizeToken).filter(Boolean);
  const jobSkills = job.requiredSkills.length > 0 ? job.requiredSkills : [job.category];

  if (workerSkillsNorm.length === 0) {
    notes.push('Add skills to your profile for accurate skill matching.');
  } else {
    for (const reqSkill of jobSkills) {
      const reqNorm = normalizeToken(reqSkill);
      if (!reqNorm) continue;
      const isMatch = workerSkillsNorm.some(
        (ws) => ws === reqNorm || ws.includes(reqNorm) || reqNorm.includes(ws)
      );
      if (isMatch) {
        matchingSkills.push(reqSkill);
      }
    }
    const categoryNorm = normalizeToken(job.category);
    const categoryBonus = workerSkillsNorm.some(
      (ws) => ws === categoryNorm || ws.includes(categoryNorm) || categoryNorm.includes(ws)
    );

    const ratio = jobSkills.length > 0 ? matchingSkills.length / jobSkills.length : 0;
    skillsScore = Math.round(ratio * 40);
    if (skillsScore === 0 && categoryBonus) {
      skillsScore = 16;
    }
  }

  // 2. Distance compatibility (25%)
  let distanceScore = 0;
  let distanceKm: number | null = null;
  let distanceType: 'exact' | 'approximate' | 'unavailable' = 'unavailable';
  let distanceNote = 'Distance unavailable';

  const workerHasCoords =
    worker.locationConsent && hasValidCoordinates(worker.latitude, worker.longitude);
  const jobHasCoords = hasValidCoordinates(job.latitude, job.longitude);

  if (workerHasCoords && jobHasCoords) {
    distanceKm = haversineDistanceKm(
      worker.latitude as number,
      worker.longitude as number,
      job.latitude as number,
      job.longitude as number
    );
    distanceType = 'exact';
    distanceNote = `${distanceKm} km away`;
    if (distanceKm <= 2) distanceScore = 25;
    else if (distanceKm <= 5) distanceScore = 22;
    else if (distanceKm <= 10) distanceScore = 18;
    else if (distanceKm <= 20) distanceScore = 13;
    else if (distanceKm <= 35) distanceScore = 7;
    else distanceScore = 2;
  } else if (worker.locationName.trim() && job.jobLocation.trim()) {
    distanceType = 'approximate';
    const wTokens = worker.locationName
      .split(',')
      .map(normalizeToken)
      .filter((t) => t.length >= 3);
    const jTokens = job.jobLocation
      .split(',')
      .map(normalizeToken)
      .filter((t) => t.length >= 3);

    const wLocality = wTokens[0] || '';
    const jLocality = jTokens[0] || '';

    if (wLocality && jLocality && (wLocality === jLocality || wLocality.includes(jLocality) || jLocality.includes(wLocality))) {
      distanceScore = 20;
      distanceNote = 'Same locality (approximate)';
    } else if (wTokens.some((wt) => jTokens.includes(wt))) {
      distanceScore = 12;
      distanceNote = 'Same city area (approximate)';
    } else {
      distanceScore = 4;
      distanceNote = 'Location match approximate';
    }
  } else {
    distanceType = 'unavailable';
    distanceScore = 0;
    distanceNote = 'Distance unavailable';
    notes.push('Location not set; distance score omitted.');
  }

  // 3. Availability & job-date compatibility (20%)
  let availabilityScore = 0;
  const parsedJobDate = new Date(`${job.jobDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const isPastDate = !Number.isNaN(parsedJobDate.getTime()) && parsedJobDate < today;
  const dayOfWeek = Number.isNaN(parsedJobDate.getTime()) ? null : parsedJobDate.getDay();
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

  if (worker.availability === 'unavailable' || isPastDate) {
    availabilityScore = 0;
    if (worker.availability === 'unavailable') {
      notes.push('Your status is currently set to unavailable.');
    }
  } else if (worker.availability === 'available_now') {
    availabilityScore = 20;
  } else if (worker.availability === 'weekends') {
    availabilityScore = isWeekend ? 20 : 6;
  } else if (worker.availability === 'weekdays') {
    availabilityScore = isWeekend === false ? 20 : 6;
  }

  // 4. Expected wage compatibility (15%)
  let wageScore = 0;
  if (typeof worker.expectedDailyWage === 'number' && worker.expectedDailyWage > 0 && job.dailyWageMax > 0) {
    if (job.dailyWageMax >= worker.expectedDailyWage) {
      wageScore = 15;
    } else if (job.dailyWageMax >= worker.expectedDailyWage * 0.85) {
      wageScore = 10;
    } else if (job.dailyWageMax >= worker.expectedDailyWage * 0.7) {
      wageScore = 5;
    } else {
      wageScore = 1;
    }
  } else {
    notes.push('Expected daily wage not set; wage score omitted.');
  }

  const matchScore = Math.max(0, Math.min(100, skillsScore + distanceScore + availabilityScore + wageScore));

  return {
    matchScore,
    matchingSkills,
    distanceKm,
    distanceType,
    distanceNote,
    breakdown: {
      skillsScore,
      distanceScore,
      availabilityScore,
      wageScore,
    },
    notes,
  };
}
