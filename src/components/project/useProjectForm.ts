import { useState, useCallback } from 'react';
import type {
  ApiProject, CreateProjectInput, ConstructionStatus, PropertyType,
  OwnershipType, Facing, Furnishing, ProjectDocument,
} from '../../services/projectsApi';
import { AMENITY_LABELS } from '../../services/projectsApi';

/**
 * Form state and wire conversion for the project form.
 *
 * Shared by the admin and builder surfaces. The form itself works in the units
 * an Indian property listing is written in — prices in lakhs, '3 BHK' as a
 * label, amenities as display text — and everything is converted to the
 * storage convention here, in one place, rather than at each call site.
 *
 * The 2026-08-11 rebuild against the supplied mockup added ~20 fields that
 * existed only in this form's local state, never sent to the backend. As of
 * this change the backend has caught up — `CreateProjectInput`/`ApiProject`
 * now carry every one of them (state/pincode/landmark, ownershipType,
 * bookingAmount, maintenanceCharges, paymentPlan, priceNegotiable,
 * brokerageApplicable, videoWalkthroughUrl, the contact fields, and
 * per-BHK-config `unitTypes` with facing/furnishing/floorsAvailable) — so
 * they are wired for real below.
 */

export const PROPERTY_TYPE_OPTIONS = ['Apartment', 'Villa', 'Plot', 'Commercial', 'Penthouse', 'Studio'] as const;
// Deliberately left as today's labels, NOT the mockup's "4+ BHK" for the top
// option. Renaming it would collide with `parseInt('4+ BHK', 10)` in
// `toPayload` below (`parseInt` already stops at the first non-digit, so
// '5+ BHK' correctly yields 5 — '4+ BHK' would yield 4, colliding with the
// plain '4 BHK' entry). Not worth the risk for a label the mockup itself
// picked arbitrarily.
export const BHK_OPTIONS = ['1 BHK', '2 BHK', '3 BHK', '4 BHK', '5+ BHK'] as const;
export const CONSTRUCTION_OPTIONS = ['Under construction', 'Ready to move', 'New launch'] as const;
export const AMENITY_OPTIONS = Object.values(AMENITY_LABELS);
export const FACING_OPTIONS = ['North', 'South', 'East', 'West', 'North-East', 'North-West', 'South-East', 'South-West'] as const;
export const FURNISHING_OPTIONS = ['Unfurnished', 'Semi-furnished', 'Fully furnished'] as const;
export const OWNERSHIP_OPTIONS = ['Freehold', 'Leasehold', 'Co-operative society'] as const;

const AMENITY_KEY_BY_LABEL = Object.fromEntries(
  Object.entries(AMENITY_LABELS).map(([key, label]) => [label, key]),
);

const PROPERTY_TYPE_KEY: Record<string, PropertyType> = {
  Apartment: 'APARTMENT', Villa: 'VILLA', Plot: 'PLOT', Commercial: 'COMMERCIAL',
  Penthouse: 'PENTHOUSE', Studio: 'STUDIO',
};
const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = {
  APARTMENT: 'Apartment', VILLA: 'Villa', PLOT: 'Plot', COMMERCIAL: 'Commercial',
  PENTHOUSE: 'Penthouse', STUDIO: 'Studio',
};

const OWNERSHIP_KEY: Record<string, OwnershipType> = {
  Freehold: 'FREEHOLD', Leasehold: 'LEASEHOLD', 'Co-operative society': 'COOPERATIVE_SOCIETY',
};
export const OWNERSHIP_LABEL: Record<OwnershipType, string> = {
  FREEHOLD: 'Freehold', LEASEHOLD: 'Leasehold', COOPERATIVE_SOCIETY: 'Co-operative society',
};

const FACING_KEY: Record<string, Facing> = {
  North: 'NORTH', South: 'SOUTH', East: 'EAST', West: 'WEST',
  'North-East': 'NORTH_EAST', 'North-West': 'NORTH_WEST',
  'South-East': 'SOUTH_EAST', 'South-West': 'SOUTH_WEST',
};
export const FACING_LABEL: Record<Facing, string> = {
  NORTH: 'North', SOUTH: 'South', EAST: 'East', WEST: 'West',
  NORTH_EAST: 'North-East', NORTH_WEST: 'North-West',
  SOUTH_EAST: 'South-East', SOUTH_WEST: 'South-West',
};

const FURNISHING_KEY: Record<string, Furnishing> = {
  Unfurnished: 'UNFURNISHED', 'Semi-furnished': 'SEMI_FURNISHED', 'Fully furnished': 'FULLY_FURNISHED',
};
export const FURNISHING_LABEL: Record<Furnishing, string> = {
  UNFURNISHED: 'Unfurnished', SEMI_FURNISHED: 'Semi-furnished', FULLY_FURNISHED: 'Fully furnished',
};

// 'New launch' is not a construction stage — it is UPCOMING plus a flag.
// Collapsing them into one enum is what made the buyer filter unimplementable.
const CONSTRUCTION_KEY: Record<string, { status: ConstructionStatus; isNewLaunch: boolean }> = {
  'Under construction': { status: 'UNDER_CONSTRUCTION', isNewLaunch: false },
  'Ready to move': { status: 'READY_TO_MOVE', isNewLaunch: false },
  'New launch': { status: 'UPCOMING', isNewLaunch: true },
};

const LAKH = 100_000;

/** One BHK type's own pricing, area, inventory and layout — see `BhkConfigCard.tsx`. */
export interface BhkConfigState {
  priceMin: string; priceMax: string;
  pricePerSqftMin: string; pricePerSqftMax: string;
  carpetArea: string; builtUpArea: string; superBuiltUpArea: string;
  totalUnits: string; soldUnits: string;
  baths: string;
  /** e.g. "2–15", free text. Sent as `UnitTypeRequest.floorsAvailable`. */
  floorsAvailable: string;
  facing: string;
  furnishing: string;
}

export const EMPTY_BHK_CONFIG: BhkConfigState = {
  priceMin: '', priceMax: '', pricePerSqftMin: '', pricePerSqftMax: '',
  carpetArea: '', builtUpArea: '', superBuiltUpArea: '',
  totalUnits: '', soldUnits: '',
  baths: '',
  floorsAvailable: '',
  facing: 'North', furnishing: 'Unfurnished',
};

export interface ProjectFormState {
  name: string; companyName: string; companyId: string; builderName: string; builderId: string;
  tagline: string; description: string;
  propertyType: string; bhk: string[];

  /** One entry per BHK label ever selected. Keyed by the label, not deleted on deselect. */
  bhkConfigs: Record<string, BhkConfigState>;

  locality: string; city: string;
  state: string;
  pincode: string;
  landmark: string;

  /** Exact pin, from the map picker. `lat`/`lng` are empty together or not at all. */
  address: string; lat: string; lng: string;

  landArea: string; totalTowers: string;
  /** Replaces the old floorsMin/floorsMax range — the mockup asks for one number. */
  totalFloors: string;
  ownershipType: string;

  constructionStatus: string; amenities: string[];
  reraNumber: string; possessionDate: string; reviewNotes: string;

  // Commercials
  bookingAmount: string;
  maintenanceCharges: string;
  paymentPlan: string;
  priceNegotiable: boolean;
  brokerageApplicable: boolean;

  // Media — the one new media field that is plain text rather than a file.
  videoWalkthroughUrl: string;

  // Contact for enquiries
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  siteVisitAvailability: string;
}

export const EMPTY_FORM: ProjectFormState = {
  name: '', companyName: '', companyId: '', builderName: '', builderId: '', tagline: '', description: '',
  propertyType: PROPERTY_TYPE_OPTIONS[0], bhk: [BHK_OPTIONS[1]],

  bhkConfigs: { [BHK_OPTIONS[1]]: EMPTY_BHK_CONFIG },

  locality: '', city: '', state: '', pincode: '', landmark: '',
  address: '', lat: '', lng: '',

  landArea: '', totalTowers: '', totalFloors: '', ownershipType: OWNERSHIP_OPTIONS[0],

  constructionStatus: CONSTRUCTION_OPTIONS[0], amenities: [],
  reraNumber: '', possessionDate: '', reviewNotes: '',

  bookingAmount: '', maintenanceCharges: '', paymentPlan: '',
  priceNegotiable: false, brokerageApplicable: true,

  videoWalkthroughUrl: '',

  contactPerson: '', contactPhone: '', contactEmail: '', siteVisitAvailability: '',
};

const str = (n?: number | null) => (n === undefined || n === null ? '' : String(n));

/**
 * `'2 BHK'`/`'5+ BHK'` display label for a raw bhk number. The single source
 * of truth for that mapping — `toPayload`'s `bhk.map(l => parseInt(l, 10))` is
 * this function's inverse, and `ListingNew.tsx`/`admin/Projects.tsx` reuse
 * this to key their `floorPlanImages` map the same way `bhkConfigs` is keyed.
 */
export const bhkLabelFor = (n: number) => (n >= 5 ? '5+ BHK' : `${n} BHK`);

/**
 * Per-configuration floor plan images, keyed the same way `bhkConfigs` is —
 * by display label, not raw bhk number — so `ProjectForm`'s
 * `floorPlanImages?.[label]` lookup works the same as `form.bhkConfigs[label]`.
 */
export function floorPlanImagesFromProject(p: ApiProject): Record<string, ProjectDocument | null> {
  return Object.fromEntries((p.unitTypes ?? []).map((ut) => [bhkLabelFor(ut.bhk), ut.floorPlanImage ?? null]));
}

/** Populates the form from an existing project, for the edit case. */
export function formFromProject(p: ApiProject): ProjectFormState {
  const constructionLabel = p.isNewLaunch
    ? 'New launch'
    : p.constructionStatus === 'READY_TO_MOVE'
      ? 'Ready to move'
      : 'Under construction';

  const bhkLabels = (p.bhk ?? []).map(bhkLabelFor);

  // Real per-config data takes priority: `unitTypes` is populated whenever a
  // project has been saved through the wired-up form (this change onward).
  // Projects saved before this change have no `unitTypes` at all, so for
  // those we fall back to the old behavior — backfilling the single flat
  // project-level price/area/unit set onto every selected BHK label, better
  // than leaving each card blank even though the per-config split then has
  // to be re-entered by hand to become accurate.
  let bhkConfigs: Record<string, BhkConfigState>;
  if (p.unitTypes && p.unitTypes.length > 0) {
    bhkConfigs = Object.fromEntries(
      p.unitTypes.map((ut) => [
        bhkLabelFor(ut.bhk),
        {
          // Wire is rupees (like the aggregate `price`); the form displays lakhs.
          priceMin: ut.priceMin != null ? String(ut.priceMin / LAKH) : '',
          priceMax: ut.priceMax != null ? String(ut.priceMax / LAKH) : '',
          pricePerSqftMin: str(ut.pricePerSqftMin),
          pricePerSqftMax: str(ut.pricePerSqftMax),
          carpetArea: str(ut.carpetAreaSqft),
          builtUpArea: str(ut.builtUpAreaSqft),
          superBuiltUpArea: str(ut.superBuiltUpAreaSqft),
          totalUnits: str(ut.totalUnits),
          soldUnits: str(ut.soldUnits),
          baths: str(ut.baths),
          floorsAvailable: ut.floorsAvailable ?? '',
          facing: ut.facing ? FACING_LABEL[ut.facing] : EMPTY_BHK_CONFIG.facing,
          furnishing: ut.furnishing ? FURNISHING_LABEL[ut.furnishing] : EMPTY_BHK_CONFIG.furnishing,
        } satisfies BhkConfigState,
      ]),
    );
  } else {
    const backfilledConfig: BhkConfigState = {
      priceMin: p.price?.min != null ? String(p.price.min / LAKH) : '',
      priceMax: p.price?.max != null ? String(p.price.max / LAKH) : '',
      pricePerSqftMin: str(p.pricePerSqft?.min),
      pricePerSqftMax: str(p.pricePerSqft?.max),
      carpetArea: str(p.carpetAreaSqft),
      builtUpArea: str(p.builtUpAreaSqft),
      superBuiltUpArea: str(p.superBuiltUpAreaSqft),
      totalUnits: str(p.totalUnits),
      soldUnits: str(p.soldUnits),
      baths: str(p.baths),
      floorsAvailable: '',
      facing: EMPTY_BHK_CONFIG.facing,
      furnishing: EMPTY_BHK_CONFIG.furnishing,
    };
    bhkConfigs = Object.fromEntries(bhkLabels.map((label) => [label, backfilledConfig]));
  }

  return {
    name: p.name,
    companyName: p.companyName === 'Unassigned' ? '' : p.companyName,
    companyId: p.companyId ?? '',
    builderName: p.builderName === 'Unassigned' ? '' : p.builderName,
    builderId: p.builderId ?? '',
    tagline: p.tagline ?? '',
    description: p.description ?? '',
    propertyType: PROPERTY_TYPE_LABEL[p.propertyType] ?? 'Apartment',
    bhk: bhkLabels,

    bhkConfigs,

    locality: p.locality ?? '',
    city: p.city ?? '',
    state: p.state ?? '', pincode: p.pincode ?? '', landmark: p.landmark ?? '',

    // Coordinates arrive GeoJSON-ordered [lng, lat] — see LocationCard.tsx.
    address: p.address ?? '',
    lat: p.coordinates ? String(p.coordinates[1]) : '',
    lng: p.coordinates ? String(p.coordinates[0]) : '',

    landArea: str(p.landAreaAcres), totalTowers: str(p.totalTowers),
    totalFloors: str(p.floors?.max ?? p.floors?.min),
    ownershipType: p.ownershipType ? OWNERSHIP_LABEL[p.ownershipType] : OWNERSHIP_OPTIONS[0],

    constructionStatus: constructionLabel,
    amenities: (p.amenities ?? []).map((k) => AMENITY_LABELS[k] ?? k),
    reraNumber: p.rera?.number ?? '',
    possessionDate: p.possessionDate ? p.possessionDate.slice(0, 10) : '',
    reviewNotes: p.adminReviewNotes ?? '',

    bookingAmount: str(p.bookingAmount),
    maintenanceCharges: p.maintenanceCharges ?? '',
    paymentPlan: p.paymentPlan ?? '',
    priceNegotiable: p.priceNegotiable,
    brokerageApplicable: p.brokerageApplicable,

    videoWalkthroughUrl: p.videoWalkthroughUrl ?? '',

    contactPerson: p.contactPerson ?? '',
    contactPhone: p.contactPhone ?? '',
    contactEmail: p.contactEmail ?? '',
    siteVisitAvailability: p.siteVisitAvailability ?? '',
  };
}

const num = (v: string): number | undefined => {
  const n = Number(v);
  return v.trim() && !Number.isNaN(n) ? n : undefined;
};

/** The BHK configs currently selected (`form.bhk`), skipping any label with no config yet. */
function selectedConfigs(form: ProjectFormState): BhkConfigState[] {
  return form.bhk.map((label) => form.bhkConfigs[label]).filter((c): c is BhkConfigState => Boolean(c));
}

function minAcross(values: (number | undefined)[]): number | undefined {
  const nums = values.filter((v): v is number => v !== undefined);
  return nums.length ? Math.min(...nums) : undefined;
}

function maxAcross(values: (number | undefined)[]): number | undefined {
  const nums = values.filter((v): v is number => v !== undefined);
  return nums.length ? Math.max(...nums) : undefined;
}

export interface ToPayloadOptions {
  /**
   * Builders may not set builderName or review notes — the server rejects them
   * outright (the schema is strict), so they must not be sent at all.
   */
  asBuilder?: boolean;
  /**
   * Builder saves only: 'DRAFT' parks the listing privately, 'PENDING_REVIEW'
   * hands it to CREM. Left undefined the server defaults to PENDING_REVIEW.
   * Sending it on an admin save is a 400, so it is only ever included
   * alongside asBuilder.
   */
  moderationStatus?: 'DRAFT' | 'PENDING_REVIEW';
}

export function toPayload(form: ProjectFormState, opts: ToPayloadOptions = {}): CreateProjectInput {
  const construction = CONSTRUCTION_KEY[form.constructionStatus];
  const configs = selectedConfigs(form);

  // The backend still expects one aggregate price/area/unit set per project,
  // not one per BHK configuration, so the per-config cards are collapsed back
  // down to a single set here — the inverse of the backfill in
  // `formFromProject` above.
  const priceMins = configs.map((c) => num(c.priceMin));
  const priceMaxs = configs.map((c) => num(c.priceMax));
  const priceLo = minAcross(priceMins);
  const priceHi = maxAcross(priceMaxs);
  const price = priceLo === undefined && priceHi === undefined
    ? undefined
    : {
      min: priceLo === undefined ? undefined : Math.round(priceLo * LAKH),
      max: priceHi === undefined ? undefined : Math.round(priceHi * LAKH),
    };

  const ppsLo = minAcross(configs.map((c) => num(c.pricePerSqftMin)));
  const ppsHi = maxAcross(configs.map((c) => num(c.pricePerSqftMax)));
  const pricePerSqft = ppsLo === undefined && ppsHi === undefined ? undefined : { min: ppsLo, max: ppsHi };

  // Stands in for a per-config unit-size range until the backend supports
  // one — the carpet-area figures across the selected configs are the
  // closest thing to "smallest unit to largest unit" available today.
  const carpetAreas = configs.map((c) => num(c.carpetArea));
  const areaLo = minAcross(carpetAreas);
  const areaHi = maxAcross(carpetAreas);
  const areaSqft = areaLo === undefined && areaHi === undefined ? undefined : { min: areaLo, max: areaHi };

  // Representative figure — the backend has one area triple per project, not
  // per configuration, so the first selected config that has each value set
  // is what gets sent.
  const carpetAreaSqft = configs.map((c) => num(c.carpetArea)).find((v) => v !== undefined);
  const builtUpAreaSqft = configs.map((c) => num(c.builtUpArea)).find((v) => v !== undefined);
  const superBuiltUpAreaSqft = configs.map((c) => num(c.superBuiltUpArea)).find((v) => v !== undefined);

  const totalUnits = configs.reduce((sum, c) => sum + (num(c.totalUnits) ?? 0), 0);
  const soldUnits = configs.reduce((sum, c) => sum + (num(c.soldUnits) ?? 0), 0);

  // Representative figure, same pattern as carpetAreaSqft/builtUpAreaSqft
  // above — the backend's project-level `baths` is one number, not a range,
  // so the first selected config with a value set wins.
  const baths = configs.map((c) => num(c.baths)).find((v) => v !== undefined);

  const totalFloorsNum = num(form.totalFloors);

  // Sibling of the flat aggregate above, not a replacement for it — the
  // backend keeps both independently settable and does not derive one from
  // the other. Sending `unitTypes` REPLACES the server's auto-derived
  // flat-range breakdown with this real per-config detail.
  const unitTypes = form.bhk.length === 0
    ? undefined
    : form.bhk.map((label) => {
      const cfg = form.bhkConfigs[label] ?? EMPTY_BHK_CONFIG;
      // priceMin/priceMax are entered in lakhs (same as the aggregate `price`
      // above) but the wire — like `price` — is rupees; converted here rather
      // than sent as-is, or a 92 (lakhs) entry would land server-side as ₹92.
      const priceMinLakhs = num(cfg.priceMin);
      const priceMaxLakhs = num(cfg.priceMax);
      return {
        bhk: parseInt(label, 10),
        baths: num(cfg.baths),
        priceMin: priceMinLakhs === undefined ? undefined : Math.round(priceMinLakhs * LAKH),
        priceMax: priceMaxLakhs === undefined ? undefined : Math.round(priceMaxLakhs * LAKH),
        pricePerSqftMin: num(cfg.pricePerSqftMin),
        pricePerSqftMax: num(cfg.pricePerSqftMax),
        carpetAreaSqft: num(cfg.carpetArea),
        builtUpAreaSqft: num(cfg.builtUpArea),
        superBuiltUpAreaSqft: num(cfg.superBuiltUpArea),
        totalUnits: num(cfg.totalUnits),
        soldUnits: num(cfg.soldUnits),
        floorsAvailable: cfg.floorsAvailable.trim() || undefined,
        facing: FACING_KEY[cfg.facing],
        furnishing: FURNISHING_KEY[cfg.furnishing],
      };
    });

  const payload: CreateProjectInput = {
    name: form.name.trim(),
    tagline: form.tagline.trim() || undefined,
    description: form.description.trim() || undefined,
    locality: form.locality.trim(),
    city: form.city.trim(),
    propertyType: PROPERTY_TYPE_KEY[form.propertyType],
    constructionStatus: construction.status,
    isNewLaunch: construction.isNewLaunch,
    bhk: form.bhk.map((l) => parseInt(l, 10)),
    baths,

    price,
    pricePerSqft,
    areaSqft,
    carpetAreaSqft,
    builtUpAreaSqft,
    superBuiltUpAreaSqft,

    landAreaAcres: num(form.landArea),
    totalTowers: num(form.totalTowers),
    // Sent as a range with equal min/max to preserve the existing wire
    // contract (`Range`) — the form itself only asks for one number, per the mockup.
    floors: totalFloorsNum === undefined ? undefined : { min: totalFloorsNum, max: totalFloorsNum },
    totalUnits,
    soldUnits,

    possessionDate: form.possessionDate || undefined,
    rera: form.reraNumber.trim() ? { number: form.reraNumber.trim() } : undefined,
    amenities: form.amenities.map((l) => AMENITY_KEY_BY_LABEL[l]).filter(Boolean),

    state: form.state.trim() || undefined,
    pincode: form.pincode.trim() || undefined,
    landmark: form.landmark.trim() || undefined,
    ownershipType: OWNERSHIP_KEY[form.ownershipType],

    bookingAmount: num(form.bookingAmount),
    maintenanceCharges: form.maintenanceCharges.trim() || undefined,
    paymentPlan: form.paymentPlan.trim() || undefined,
    priceNegotiable: form.priceNegotiable,
    brokerageApplicable: form.brokerageApplicable,

    videoWalkthroughUrl: form.videoWalkthroughUrl.trim() || undefined,

    contactPerson: form.contactPerson.trim() || undefined,
    contactPhone: form.contactPhone.trim() || undefined,
    contactEmail: form.contactEmail.trim() || undefined,
    siteVisitAvailability: form.siteVisitAvailability.trim() || undefined,

    unitTypes,
  };

  const lat = num(form.lat);
  const lng = num(form.lng);
  if (lat !== undefined && lng !== undefined) {
    // Wire order is GeoJSON's [lng, lat] — see LocationCard.tsx.
    payload.coordinates = [lng, lat];
  }
  if (form.address.trim()) payload.address = form.address.trim();

  if (opts.asBuilder) {
    if (opts.moderationStatus) payload.moderationStatus = opts.moderationStatus;
  } else {
    payload.companyName = form.companyName.trim() || undefined;
    payload.companyId = form.companyId || undefined;
    payload.builderName = form.builderName.trim() || undefined;
    payload.builderId = form.builderId || undefined;
    payload.adminReviewNotes = form.reviewNotes.trim() || undefined;
  }

  return payload;
}

export function useProjectForm(initial?: ApiProject) {
  const [form, setForm] = useState<ProjectFormState>(
    initial ? formFromProject(initial) : EMPTY_FORM,
  );

  const set = useCallback(
    <K extends keyof ProjectFormState>(key: K, value: ProjectFormState[K]) =>
      setForm((f) => ({ ...f, [key]: value })),
    [],
  );

  const reset = useCallback((p?: ApiProject) => setForm(p ? formFromProject(p) : EMPTY_FORM), []);

  const isValid =
    form.name.trim().length > 1 &&
    form.locality.trim().length > 0 &&
    form.city.trim().length > 0 &&
    form.bhk.length > 0 &&
    // Caught here as well as server-side, so the user sees it before saving.
    selectedConfigs(form).every((c) => (num(c.soldUnits) ?? 0) <= (num(c.totalUnits) ?? Infinity));
  // Contact person and phone are shown as visually required (per the mockup)
  // but are not part of `isValid` — both are optional server-side, so making
  // them block a save here would be stricter than the server actually is.

  return { form, set, setForm, reset, isValid };
}
