export interface LocationPreset {
  name: string;
  latitude: number;
  longitude: number;
}

export const BENGALURU_LOCATIONS: LocationPreset[] = [
  { name: 'Whitefield, Bengaluru', latitude: 12.9698, longitude: 77.75 },
  { name: 'Koramangala, Bengaluru', latitude: 12.9352, longitude: 77.6245 },
  { name: 'Indiranagar, Bengaluru', latitude: 12.9784, longitude: 77.6408 },
  { name: 'Jayanagar, Bengaluru', latitude: 12.9308, longitude: 77.5838 },
  { name: 'HSR Layout, Bengaluru', latitude: 12.9121, longitude: 77.6446 },
  { name: 'Yeshwanthpur, Bengaluru', latitude: 13.025, longitude: 77.534 },
  { name: 'Electronic City, Bengaluru', latitude: 12.8399, longitude: 77.677 },
  { name: 'Yelahanka, Bengaluru', latitude: 13.1007, longitude: 77.5963 },
  { name: 'Rajajinagar, Bengaluru', latitude: 12.9982, longitude: 77.553 },
  { name: 'Marathahalli, Bengaluru', latitude: 12.9591, longitude: 77.6974 },
  { name: 'BTM Layout, Bengaluru', latitude: 12.9166, longitude: 77.6101 },
  { name: 'Hebbal, Bengaluru', latitude: 13.0358, longitude: 77.597 },
];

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

export const COMMON_SKILLS = [
  'Masonry',
  'Cement Mixing',
  'Site Helper',
  'Wall Painting',
  'Putty Work',
  'Pipe Fitting',
  'Tap Repair',
  'Wiring',
  'Fan Installation',
  'Gardening',
  'Soil Prep',
  'Deep Cleaning',
  'Floor Mopping',
  'Driving',
  'LMV License',
  'South Indian Cooking',
  'Kitchen Helper',
  'Housekeeping',
  'Laundry',
  'Loading & Unloading',
];

export function matchLocationPreset(name: string): LocationPreset | undefined {
  const lower = name.trim().toLowerCase();
  return BENGALURU_LOCATIONS.find(
    (loc) => loc.name.toLowerCase() === lower || loc.name.toLowerCase().includes(lower)
  );
}
