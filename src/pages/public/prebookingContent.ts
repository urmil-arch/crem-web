/**
 * Static content for the pre-booking landing page.
 *
 * The footer's five link columns and their preview dialogs used to live here
 * too. They are gone (2026-08-17): every entry pointed at a gated or unbuilt
 * surface and offered "Sign in" as its way out, which is the wrong promise on a
 * page for a product that has not opened.
 *
 * Everything here is copy, not data. Pre-booking is a pre-launch wait list CREM
 * takes from builders and buyers before the catalogue opens; there is no
 * endpoint behind it in `crem-stud` (commerce and campaigns do not exist yet,
 * see CLAUDE.md), so the page reads from this file.
 *
 * The page was cut back to the four things the client brief asks for — join the
 * wait list, choose your category, one supporting line, what CREM is plus the
 * intro video — so the marketing arrays this file used to hold (process tiles,
 * showcase carousel, trust stats, segments, insights) are gone with the
 * sections that rendered them.
 */

/**
 * The supporting line under the wait-list form.
 *
 * TODO: placeholder. The client is finalising this copy and will send it
 * separately; swap the string, not the layout.
 */
export const TAGLINE = 'Verified projects. Checked paperwork. One place to decide from.';

/** The "What is CREM" paragraph. */
export const ABOUT_CREM =
  'CREM is A research platform for Indian real estate. We visit projects, read their filings, and publish what we find — so buyers decide on checked facts and builders list with nothing to hide.';

export interface Feature {
  /** Matches an export of `lucide-react`; resolved in `AboutCrem`. */
  icon: 'Camera' | 'FileCheck2' | 'Gauge' | 'BadgeCheck' | 'MessagesSquare' | 'LayoutDashboard';
  /** Who this one is for, so a visitor can skip the half that is not theirs. */
  audience: 'For buyers' | 'For builders' | 'Both';
  title: string;
  body: string;
}

/**
 * What CREM does, as six cards under the "What is CREM" paragraph.
 *
 * Written as the platform's standing practice, not as a roadmap. Every one of
 * these describes something the product is built around and the team already
 * does by hand — the site visit, the filings check, the published score, the
 * inquiry thread, the builder's own view of their listings. Nothing here
 * promises a feature that does not exist: the report *purchase* flow is
 * deliberately absent, because payments are still a skeleton in `crem-stud`
 * and a landing page claiming a paid product it cannot sell is the one lie a
 * client demo would catch.
 */
export const FEATURES: Feature[] = [
  {
    icon: 'Camera',
    audience: 'Both',
    title: 'A physical site visit',
    body: 'Someone walks the project and photographs what is actually built, dated, against the timeline the builder declared.',
  },
  {
    icon: 'FileCheck2',
    audience: 'Both',
    title: 'Filings read, not skimmed',
    body: 'RERA registration, layout sanctions and approval documents checked against the official record rather than the brochure.',
  },
  {
    icon: 'Gauge',
    audience: 'For buyers',
    title: 'A trust score you can compare',
    body: 'One figure per project, built only from verified inputs, published alongside the reasoning behind it.',
  },
  {
    icon: 'BadgeCheck',
    audience: 'For buyers',
    title: 'Verified listings only',
    body: 'The catalogue opens with projects that have already been through the checks. Nothing goes live on a builder’s word alone.',
  },
  {
    icon: 'MessagesSquare',
    audience: 'Both',
    title: 'One thread per project',
    body: 'Questions reach the builder in one place and stay there — answerable by anyone on their team, nothing lost to a personal inbox.',
  },
  {
    icon: 'LayoutDashboard',
    audience: 'For builders',
    title: 'Your launch, in one view',
    body: 'Views, inquiries and where each listing sits in review — a builder’s whole launch on one screen.',
  },
];
