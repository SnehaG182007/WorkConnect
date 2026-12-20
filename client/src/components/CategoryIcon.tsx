import {
  Briefcase,
  Car,
  ChefHat,
  Droplets,
  HardHat,
  Home,
  Paintbrush,
  Sparkles,
  Sprout,
  Zap,
} from 'lucide-react';

export function CategoryIcon({ category, className = 'h-5 w-5' }: { category: string; className?: string }) {
  const normalized = category.toLowerCase();
  if (normalized.includes('construction')) return <HardHat className={className} />;
  if (normalized.includes('paint')) return <Paintbrush className={className} />;
  if (normalized.includes('plumb')) return <Droplets className={className} />;
  if (normalized.includes('electr')) return <Zap className={className} />;
  if (normalized.includes('farm')) return <Sprout className={className} />;
  if (normalized.includes('clean')) return <Sparkles className={className} />;
  if (normalized.includes('driv')) return <Car className={className} />;
  if (normalized.includes('cook')) return <ChefHat className={className} />;
  if (normalized.includes('house')) return <Home className={className} />;
  return <Briefcase className={className} />;
}
