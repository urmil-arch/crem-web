import { api } from '../lib/api';
import type { RecommendedProject } from './recommendationsApi';

/**
 * Admin analytics for the recommendation system.
 *
 * Three of the four calls go through admin-service (`/admins/recommendations/**`), which holds
 * the permission check. The fourth — previewing what a buyer is actually being shown — goes
 * straight to project-service, because that is where the ranking runs and proxying it would add
 * a service dependency to return a payload admin-service never reads.
 */

export interface Count {
  label: string;
  count: number;
}

export interface DailyCount {
  day: string;
  count: number;
}

export interface RecommendationAnalytics {
  windowDays: number;
  coverage: {
    totalBuyers: number;
    buyersWithProfiles: number;
    personalizableBuyers: number;
    activeBuyersInWindow: number;
    personalizationThreshold: number;
    coverageRate: number;
  };
  quality: {
    impressions: number;
    clicks: number;
    /** Null rather than 0 when nothing has been shown — unknown is not the same as bad. */
    clickThroughRate: number | null;
    dismissals: number;
    dismissalRate: number | null;
    clickedListings: number;
    convertedListings: number;
    conversionRate: number | null;
    attributionWindowDays: number;
  };
  signalsByType: Count[];
  dailyVolume: DailyCount[];
  engagementStages: Count[];
  demand: {
    topCities: Count[];
    topLocalities: Count[];
    topPropertyTypes: Count[];
    medianInferredPriceMin: number;
    medianInferredPriceMax: number;
  };
}

export interface TasteProfile {
  observed: {
    cities: Record<string, number>;
    localities: Record<string, number>;
    propertyTypes: Record<string, number>;
    bhk: Record<string, number>;
    companies: Record<string, number>;
    amenities: Record<string, number>;
    constructionStatus: Record<string, number>;
  };
  declared: {
    intent: string | null;
    propertyTypes: string[];
    bhk: number[];
    priceMin: number;
    priceMax: number;
    cities: string[];
    localities: string[];
    mustHaveAmenities: string[];
    possessionTimeline: string | null;
    homeCity: string | null;
  };
  inferredPriceMin: number;
  inferredPriceMax: number;
  engagementStage: 'BROWSING' | 'SHORTLISTING' | 'INQUIRING';
  excludedProjectIds: string[];
  recentlySeenProjectIds: string[];
  signalCount: number;
}

export interface BuyerActivity {
  type: string;
  projectId: string | null;
  weight: number;
  context: {
    city?: string | null;
    locality?: string | null;
    propertyType?: string | null;
    bhk?: number[] | null;
    priceMin?: number | null;
    priceMax?: number | null;
    companyId?: string | null;
    constructionStatus?: string | null;
    amenities?: string[] | null;
    source?: string | null;
    dwellMs?: number | null;
  } | null;
  occurredAt: string;
}

export const getRecommendationAnalytics = (windowDays = 30) =>
  api.get<RecommendationAnalytics>(`/admins/recommendations?windowDays=${windowDays}`);

export const getBuyerTasteProfile = (buyerId: string) =>
  api.get<TasteProfile>(`/admins/recommendations/buyers/${buyerId}/profile`);

export const getBuyerActivity = (buyerId: string, limit = 50) =>
  api.get<BuyerActivity[]>(`/admins/recommendations/buyers/${buyerId}/timeline?limit=${limit}`);

/**
 * What this buyer would be served right now, scores and reasons included — run through the
 * real scorer rather than reconstructed from the profile, so what an admin reads here is what
 * the buyer actually gets.
 */
export const previewRecommendations = (buyerId: string, limit = 5) =>
  api.get<RecommendedProject[]>(`/projects/recommended?limit=${limit}&forBuyerId=${buyerId}`);
