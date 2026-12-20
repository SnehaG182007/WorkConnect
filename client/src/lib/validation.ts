import { z } from 'zod';

export function isValidIndianPhone(raw: string): boolean {
  const cleaned = raw.replace(/[\s\-()]/g, '');
  return /^(?:\+91|91|0)?[6-9]\d{9}$/.test(cleaned);
}

export const workerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.'),
  phoneNumber: z.string().trim().refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number.'),
  password: z.string().min(6, 'Password/PIN must be at least 6 characters.'),
  locationName: z.string().trim().min(2, 'Please enter or select your location.'),
  skills: z.array(z.string()).min(1, 'Select or enter at least one skill.'),
  expectedDailyWage: z.coerce.number().int().min(100, 'Expected daily wage must be at least ₹100.').max(25000),
});

export const employerRegisterSchema = z.object({
  fullName: z.string().trim().min(2, 'Your full name is required.'),
  phoneNumber: z.string().trim().refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number.'),
  email: z.string().trim().email('Enter a valid email address.').optional().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
  employerName: z.string().trim().min(2, 'Business or employer name is required.'),
  employerType: z.enum(['individual', 'business', 'contractor']),
  location: z.string().trim().min(2, 'Location is required.'),
  contactInformation: z.string().trim().min(5, 'Contact information is required.'),
});

export const loginSchema = z.object({
  phoneNumber: z.string().trim().refine(isValidIndianPhone, 'Enter a valid 10-digit Indian mobile number.'),
  password: z.string().min(1, 'Password is required.'),
});

export const jobPostSchema = z
  .object({
    title: z.string().trim().min(4, 'Job title must be at least 4 characters.'),
    description: z.string().trim().min(10, 'Description must be at least 10 characters.'),
    category: z.string().trim().min(2, 'Please select a category.'),
    requiredSkills: z.array(z.string()).min(1, 'Specify at least one required skill.'),
    jobLocation: z.string().trim().min(2, 'Please enter or select a job location.'),
    dailyWageMin: z.coerce.number().int().min(100, 'Minimum wage must be at least ₹100.').max(50000),
    dailyWageMax: z.coerce.number().int().min(100, 'Maximum wage must be at least ₹100.').max(50000),
    workingHours: z.string().trim().min(3, 'Enter working hours (e.g. 9:00 AM - 5:00 PM).'),
    workersRequired: z.coerce.number().int().min(1, 'At least 1 worker is required.').max(100),
    jobDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a valid job date.'),
    duration: z.string().trim().min(2, 'Enter job duration (e.g. 1 day, 3 days).'),
  })
  .refine((d) => d.dailyWageMax >= d.dailyWageMin, {
    message: 'Maximum daily wage must be greater than or equal to minimum daily wage.',
    path: ['dailyWageMax'],
  });
