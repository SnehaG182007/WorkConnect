export type UserRole = 'worker' | 'employer' | 'both';
export type Language = 'en' | 'kn';
export type AvailabilityStatus = 'available_now' | 'weekdays' | 'weekends' | 'unavailable';
export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface User {
  id: number;
  fullName: string;
  phoneNumber: string;
  email: string | null;
  role: UserRole;
  preferredLanguage: Language;
  isDemo: boolean;
}

export interface WorkerProfile {
  userId: number;
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  locationConsent: boolean;
  skills: string[];
  expectedDailyWage: number | null;
  availability: AvailabilityStatus;
  profileCompletion: number;
  averageRating: number;
  reviewCount: number;
}

export interface EmployerProfile {
  userId: number;
  employerName: string;
  employerType: 'individual' | 'business' | 'contractor';
  location: string;
  verificationStatus: VerificationStatus;
  contactInformation: string;
  averageRating: number;
  reviewCount: number;
}

export interface MatchBreakdown {
  skillsScore: number;
  distanceScore: number;
  availabilityScore: number;
  wageScore: number;
}

export interface JobMatch {
  matchScore: number;
  matchingSkills: string[];
  distanceKm: number | null;
  distanceType: 'exact' | 'approximate' | 'unavailable';
  distanceNote: string;
  breakdown: MatchBreakdown;
  notes: string[];
}

export interface Job {
  id: number;
  employerId: number;
  employerName: string;
  employerType: string;
  employerLocation?: string;
  employerVerificationStatus: VerificationStatus;
  employerRating: number;
  employerReviewCount: number;
  employerContactInformation?: string | null;
  title: string;
  description: string;
  category: string;
  requiredSkills: string[];
  jobLocation: string;
  latitude: number | null;
  longitude: number | null;
  dailyWageMin: number;
  dailyWageMax: number;
  workingHours: string;
  workersRequired: number;
  acceptedCount: number;
  jobDate: string;
  duration: string;
  isUrgent: boolean;
  status: 'open' | 'closed' | 'completed' | 'expired';
  isDemo: boolean;
  createdAt: string;
  myApplicationStatus?: string | null;
  myApplication?: {
    id: number;
    status: string;
    workerNote: string;
    appliedAt: string;
  } | null;
  match: JobMatch | null;
}

export interface EmployerJobSummary {
  id: number;
  employerId: number;
  title: string;
  description: string;
  category: string;
  requiredSkills: string[];
  jobLocation: string;
  latitude: number | null;
  longitude: number | null;
  dailyWageMin: number;
  dailyWageMax: number;
  workingHours: string;
  workersRequired: number;
  jobDate: string;
  duration: string;
  isUrgent: boolean;
  status: 'open' | 'closed' | 'completed' | 'expired';
  isDemo: boolean;
  createdAt: string;
  totalApplicants: number;
  pendingApplicants: number;
  acceptedApplicants: number;
  completedApplicants: number;
}

export interface WorkerApplication {
  id: number;
  jobId: number;
  employerId: number;
  applicationStatus: 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'completed';
  workerNote: string;
  appliedAt: string;
  updatedAt: string;
  job: {
    title: string;
    category: string;
    jobLocation: string;
    dailyWageMin: number;
    dailyWageMax: number;
    workingHours: string;
    jobDate: string;
    duration: string;
    isUrgent: boolean;
    status: string;
    isDemo: boolean;
  };
  employerName: string;
  employerVerificationStatus: VerificationStatus;
  employerRating: number;
  employerContactInformation: string | null;
  canReview: boolean;
  hasReviewed: boolean;
}

export interface JobApplicant {
  id: number;
  jobId: number;
  workerId: number;
  applicationStatus: 'pending' | 'accepted' | 'rejected' | 'withdrawn' | 'completed';
  workerNote: string;
  appliedAt: string;
  updatedAt: string;
  worker: {
    fullName: string;
    phoneNumber: string | null;
    locationName: string;
    skills: string[];
    expectedDailyWage: number | null;
    availability: AvailabilityStatus;
    averageRating: number;
    reviewCount: number;
    preferredLanguage: Language;
  };
  canReview: boolean;
  hasReviewed: boolean;
}

export interface NotificationItem {
  id: number;
  type: string;
  title: string;
  message: string;
  relatedJobId: number | null;
  isRead: boolean;
  createdAt: string;
}

export interface ReviewItem {
  id: number;
  jobId: number;
  jobTitle: string;
  reviewerName: string;
  rating: number;
  comment: string;
  createdAt: string;
}
