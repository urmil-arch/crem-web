import {
  Waves,
  Dumbbell,
  TreePine,
  ShieldCheck,
  Car,
  Users,
  Trees,
  Baby,
  BatteryCharging,
  ArrowUpDown,
  CloudRain,
  Phone,
  Cctv,
  type LucideProps,
} from 'lucide-react';

type LucideIcon = typeof ShieldCheck;

const ICONS = { Waves, Dumbbell, TreePine, ShieldCheck, Car, Users, Trees };

/**
 * The backend's canonical amenity keys, which the mock data's lucide-name
 * strings never covered. Both vocabularies resolve here, so a real project and
 * a mock one render through the same component — this is the icon half of the
 * mapping whose display-text half is AMENITY_LABELS in services/projectsApi.ts.
 */
const AMENITY_KEY_ICONS: Record<string, LucideIcon> = {
  SWIMMING_POOL: Waves,
  GYM: Dumbbell,
  CLUBHOUSE: Users,
  CHILDRENS_PLAY_AREA: Baby,
  SECURITY_24X7: ShieldCheck,
  POWER_BACKUP: BatteryCharging,
  COVERED_PARKING: Car,
  GARDEN: Trees,
  LIFT: ArrowUpDown,
  RAINWATER_HARVESTING: CloudRain,
  INTERCOM: Phone,
  CCTV_SURVEILLANCE: Cctv,
};

export function AmenityIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = ICONS[name as keyof typeof ICONS] ?? AMENITY_KEY_ICONS[name] ?? ShieldCheck;
  return <Icon {...props} />;
}
