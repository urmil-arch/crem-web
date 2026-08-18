export type ProjectBadge = 'Most Loved' | 'Highly Viewed' | 'New Launch' | null;
export type ProjectStatus = 'Under Construction' | 'Ready to Move' | 'Upcoming' | 'New Launch';
export type ReraStatus = 'registered' | 'pending';

export interface Amenity {
  icon: string;
  label: string;
}

export interface UnitType {
  config: string;
  sqft: string;
  priceRange: string;
  sold: number;
  total: number;
}

export interface Project {
  id: string;
  builderId: string;
  builderName: string;
  name: string;
  locality: string;
  city: string;
  bhk: string;
  sqft: string;
  baths: string;
  price: string;
  originalPrice: string;
  pricePerSqft: string;
  rating: number;
  ratingCount: string;
  rera: boolean;
  reraNumber: string;
  reraStatus: ReraStatus;
  badge: ProjectBadge;
  status: ProjectStatus;
  possession: string;
  soldUnits: number;
  totalUnits: number;
  images: string[];
  accentColor: string;
  amenities: Amenity[];
  unitTypes: UnitType[];
  highlights: { title: string; subtitle: string }[];
}

export interface Builder {
  id: string;
  initials: string;
  name: string;
  location: string;
  yearsActive: number;
  rating: number;
  ratingCount: number;
  completed: number;
  ongoing: number;
  certifications: string[];
  totalCities: number;
}

export interface Locality {
  id: string;
  name: string;
  city: string;
  count: number;
  saved: boolean;
  image: string;
  accentColor: string;
}

export interface TrustScore {
  label: string;
  score: number;
}

export interface ProjectReport {
  projectId: string;
  overallScore: number;
  constructionProgress: number;
  trustScores: TrustScore[];
}

export type UserRole = 'buyer' | 'builder' | 'admin';

export type Gender = 'MALE' | 'FEMALE' | 'OTHER';

export interface UserProfile {
  id: string;
  name: string;
  phone: string;
  email: string;
  location: string;
  role: UserRole;
  savedProjectIds: string[];
  purchasedReportIds: string[];
  /** Buyer only, most recent first, capped at 10 server-side. Empty for builder/admin. */
  recentSearches: string[];
  joinedDate: string;
  /** Admin accounts only — which staff sub-role and what it can do. Undefined for buyer/builder. */
  adminRole?: 'SUPER_ADMIN' | 'STAFF';
  permissions?: string[];
  /** Buyer's own photo, or a builder login's `profilePhoto`. Empty string when unset — same convention as `email`/`location`. */
  avatarUrl?: string;
  /** Buyer only, so far. Undefined when never set — the field is optional. */
  gender?: Gender;
  /**
   * Buyer only, so far — `true` once `name` is set, per the backend's own rule.
   * Undefined for builder/admin, which have no onboarding gate today; treat as
   * "nothing to gate on" rather than "incomplete".
   */
  isProfileComplete?: boolean;
}
