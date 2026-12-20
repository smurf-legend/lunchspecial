// Config for the /deals/[slug] landing pages — one per price tier and one
// per weekday, matching how people actually search ("lunch under $15 in
// Sydney", "Friday lunch specials") rather than only being reachable
// through the homepage's price dropdown (which, per PriceFilter.tsx, isn't
// scoped to a suburb anyway) or buried in availableDays with no page of
// its own.
export type LandingPageDef =
  | { slug: string; kind: "price"; threshold: number; label: string }
  | { slug: string; kind: "day"; abbrev: string; label: string }
  // A simple boolean-field page — currently just student deals, but kept
  // generic (field name + its own heading/description phrasing) rather
  // than hardcoding "student" everywhere, in case another self-tagged flag
  // (e.g. greatValue) gets its own landing page later.
  | { slug: string; kind: "flag"; field: "studentDeal"; label: string; whenPhrase: string };

export const LANDING_PAGES: LandingPageDef[] = [
  { slug: "under-15", kind: "price", threshold: 15, label: "Under $15" },
  { slug: "under-20", kind: "price", threshold: 20, label: "Under $20" },
  { slug: "under-25", kind: "price", threshold: 25, label: "Under $25" },
  { slug: "monday", kind: "day", abbrev: "Mon", label: "Monday" },
  { slug: "tuesday", kind: "day", abbrev: "Tue", label: "Tuesday" },
  { slug: "wednesday", kind: "day", abbrev: "Wed", label: "Wednesday" },
  { slug: "thursday", kind: "day", abbrev: "Thu", label: "Thursday" },
  { slug: "friday", kind: "day", abbrev: "Fri", label: "Friday" },
  { slug: "saturday", kind: "day", abbrev: "Sat", label: "Saturday" },
  { slug: "sunday", kind: "day", abbrev: "Sun", label: "Sunday" },
  {
    slug: "student",
    kind: "flag",
    field: "studentDeal",
    label: "Student",
    whenPhrase: "with a student discount",
  },
];

export function getLandingPageDef(slug: string): LandingPageDef | undefined {
  return LANDING_PAGES.find((p) => p.slug === slug);
}

// Shared where-fragment, so the page and the "how many active deals does
// this page have" sitemap/nav check use exactly the same filter. A price
// tier excludes $0 rows deliberately — those are free add-ons tied to
// another purchase (e.g. "Free Soup Base with Hotpot Order"), not a
// standalone lunch, and letting them into "under $15" would be technically
// true but misleading as the page's headline deal.
//
// For a price range (e.g. $25–$40), the *top* of the range is what decides
// whether it belongs on a given tier — filtering on priceRangeMin would let
// a $25–$40 "specials menu" onto the Under $30 page even though most of
// what's on it costs more than $30. Threshold comparisons are inclusive
// (<=): "at or under the limit" per the brief, so a $15.00 deal counts
// toward Under $15.
export function landingPageWhere(def: LandingPageDef): any {
  if (def.kind === "price") {
    return {
      OR: [
        { specialPrice: { gt: 0, lte: def.threshold } },
        { AND: [{ priceRangeMin: { gt: 0 } }, { priceRangeMax: { lte: def.threshold } }] },
      ],
    };
  }
  if (def.kind === "flag") {
    return { [def.field]: true };
  }
  return { availableDays: { contains: def.abbrev } };
}

export function landingPageHeading(def: LandingPageDef): string {
  if (def.kind === "price") return `Lunch ${def.label} in Sydney`;
  if (def.kind === "flag") return `${def.label} Discounts in Sydney`;
  return `${def.label} Lunch Specials in Sydney`;
}

// A page with too few live deals reads as broken rather than useful, and
// isn't worth a sitemap entry or a nav link — threshold matches what the
// "do Job 2" approval checked each candidate page against before this was
// built (all ten cleared it).
export const MIN_ACTIVE_DEALS = 5;
