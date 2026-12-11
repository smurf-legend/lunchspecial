// Shared, non-personalized reads used by the homepage, suburb, state and
// special pages — wrapped in unstable_cache so a burst of crawler/bot hits
// (or the same page loading repeatedly) reuses one query result instead of
// hitting Postgres every single time. These pages already render dynamically
// per request (they read the session for favorites/admin state), so a plain
// `revalidate` export on the page has no effect — only caching the actual
// data fetch, separately from the per-request personalization, cuts the
// database load. User-specific reads (favorites, isAdmin, isAuthor) stay
// uncached and outside these functions.
//
// 7 days, because Neon suspends compute after ~5 idle minutes and every cache
// miss wakes it: crawlers asking for a different page each time kept it awake
// around the clock even with a 24-hour lifetime. This is only safe because
// every write made through the app busts the matching tag (see bustCache.ts),
// and a nightly job (/api/cron/warm-cache) refills the cache in one burst.
// Writes made by scripts straight to the database do not bust, so call
// /api/revalidate?warm=1 afterwards.
import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { idFromSlug } from "@/lib/slugify";
import { getRelatedSpecials } from "@/lib/relatedSpecials";
import { LANDING_PAGES, landingPageWhere, MIN_ACTIVE_DEALS } from "@/lib/dealLandingPages";

const REVALIDATE_SECONDS = 604800;
const CATEGORIES_REVALIDATE_SECONDS = 604800;

const specialCardInclude = {
  suburbs: { include: { suburb: true } },
  categories: { include: { category: true } },
  _count: { select: { comments: true } },
} as const;

export const getSuburbBySlugCached = unstable_cache(
  (slug: string) => prisma.suburb.findUnique({ where: { slug } }),
  ["suburb-by-slug"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// For the curated "nearby" list in suburbContent.ts — looks up display
// name/slug/postcode for a short, known set of slugs in one query, in the
// order given, rather than one getSuburbBySlugCached call per link.
export const getSuburbsBySlugsCached = unstable_cache(
  async (slugs: string[]) => {
    const rows = await prisma.suburb.findMany({
      where: { slug: { in: slugs } },
      select: { name: true, slug: true },
    });
    const bySlug = new Map(rows.map((r) => [r.slug, r]));
    return slugs.map((slug) => bySlug.get(slug)).filter((r): r is { name: string; slug: string } => !!r);
  },
  ["suburbs-by-slugs"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSuburbHasLocalSpecialCached = unstable_cache(
  async (suburbId: string) => {
    const row = await prisma.specialSuburb.findFirst({
      where: { suburbId, special: { hidden: false, needsReview: false } },
      select: { specialId: true },
    });
    return !!row;
  },
  ["suburb-has-local-special"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSuburbSpecialsCached = unstable_cache(
  (suburbId: string) =>
    prisma.special.findMany({
      where: {
        hidden: false,
        needsReview: false,
        OR: [{ suburbs: { some: { suburbId } } }, { chainWide: true }],
      },
      orderBy: [{ score: "desc" }, { createdAt: "desc" }],
      take: 20,
      include: specialCardInclude,
    }),
  ["suburb-specials"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// Home page filters vary a lot (sort/suburb/category/location/price/state),
// so the cache key is the exact query shape rather than one fixed key —
// unstable_cache is fine with an arbitrary number of distinct keys, and the
// common case (bare "/" and a handful of popular filters) is what actually
// benefits, since that's what most crawler and repeat-visitor hits look like.
export const getHomeSpecialsCached = unstable_cache(
  async (where: any, orderBy: any, skip: number, take: number) => {
    const [specials, totalMatching] = await Promise.all([
      prisma.special.findMany({ where, orderBy, skip, take, include: specialCardInclude }),
      prisma.special.count({ where }),
    ]);
    return { specials, totalMatching };
  },
  ["home-specials"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSpecialDetailCached = unstable_cache(
  (id: string) =>
    prisma.special.findUnique({
      where: { id },
      include: {
        author: { select: { name: true, _count: { select: { specials: true, comments: true } } } },
        suburbs: { include: { suburb: true } },
        categories: { include: { category: true } },
      },
    }),
  ["special-detail"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSpecialCommentsCached = unstable_cache(
  (specialId: string) =>
    prisma.comment.findMany({
      where: { specialId },
      include: {
        author: { select: { name: true, _count: { select: { specials: true, comments: true } } } },
      },
      orderBy: { createdAt: "asc" },
    }),
  ["special-comments"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSameChainRowsCached = unstable_cache(
  (url: string, excludeId: string) =>
    prisma.special.findMany({
      where: { url, id: { not: excludeId }, hidden: false, needsReview: false },
      select: { id: true, address: true, suburbs: { include: { suburb: true } } },
    }),
  ["same-chain-rows"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getSameVenueSpecialsCached = unstable_cache(
  (venueName: string, address: string, excludeId: string) =>
    prisma.special.findMany({
      where: { venueName, address, id: { not: excludeId }, hidden: false, needsReview: false },
      select: { id: true, title: true },
      orderBy: { createdAt: "asc" },
    }),
  ["same-venue-specials"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

export const getCategoriesCached = unstable_cache(
  () => prisma.category.findMany({ orderBy: { name: "asc" } }),
  ["categories-all"],
  { revalidate: CATEGORIES_REVALIDATE_SECONDS, tags: ["categories"] }
);

export const getSuburbDealCountCached = unstable_cache(
  (suburbId: string) =>
    prisma.special.count({
      where: {
        hidden: false,
        needsReview: false,
        OR: [{ suburbs: { some: { suburbId } } }, { chainWide: true }],
      },
    }),
  ["suburb-deal-count"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// Table Talk post fields the share image needs. Falls back to the old slug
// column for legacy links with no id suffix, same as the post page itself.
export const getBlogPostForShareImageCached = unstable_cache(
  async (slugParam: string) => {
    const select = { title: true, excerpt: true, imageUrl: true, hidden: true } as const;
    const post = await prisma.blogPost.findUnique({ where: { id: idFromSlug(slugParam) }, select });
    if (post) return post;
    return prisma.blogPost.findUnique({ where: { slug: slugParam }, select });
  },
  ["blog-post-share-image"],
  { revalidate: REVALIDATE_SECONDS, tags: ["blog"] }
);

export const getLiveSuburbSlugsCached = unstable_cache(
  async () => {
    const rows = await prisma.suburb.findMany({
      where: { specials: { some: { special: { hidden: false, needsReview: false } } } },
      select: { slug: true },
      orderBy: { slug: "asc" },
    });
    return rows.map((r) => r.slug);
  },
  ["live-suburb-slugs"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// For the /suburbs directory page — every suburb with at least one live
// local special (same "local, not just chain-wide" definition used for the
// noindex gate on the suburb page itself), with its deal count for a quick
// scan down the list.
export const getLiveSuburbsCached = unstable_cache(
  async () => {
    const suburbs = await prisma.suburb.findMany({
      where: { specials: { some: { special: { hidden: false, needsReview: false } } } },
      select: { id: true, name: true, slug: true, postcode: true },
      orderBy: { name: "asc" },
    });
    const counts = await prisma.specialSuburb.groupBy({
      by: ["suburbId"],
      where: { special: { hidden: false, needsReview: false } },
      _count: { suburbId: true },
    });
    const countBySuburbId = new Map(counts.map((c) => [c.suburbId, c._count.suburbId]));
    return suburbs.map((s) => ({ ...s, dealCount: countBySuburbId.get(s.id) ?? 0 }));
  },
  ["live-suburbs-directory"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// Nearest other suburbs that currently have a live local special, for the
// "Lunch specials nearby" block on a suburb page with no curated nearby
// list (see SUBURB_INTROS in suburbContent.ts). Same Haversine-in-SQL
// approach as /api/suburbs/nearest, but excluding the suburb itself and
// returning several rows instead of just the closest one.
export const getNearbySuburbsCached = unstable_cache(
  (suburbId: string, lat: number, lng: number, limit: number) =>
    prisma.$queryRaw<{ name: string; slug: string }[]>`
      SELECT s.name, s.slug
      FROM "Suburb" s
      WHERE s.id != ${suburbId} AND s.latitude IS NOT NULL AND s.longitude IS NOT NULL
        AND EXISTS (
          SELECT 1 FROM "SpecialSuburb" ss
          JOIN "Special" sp ON sp.id = ss."specialId"
          WHERE ss."suburbId" = s.id AND sp.hidden = false AND sp."needsReview" = false
        )
      ORDER BY (
        6371 * acos(
          least(1, greatest(-1,
            cos(radians(${lat})) * cos(radians(s.latitude)) * cos(radians(s.longitude) - radians(${lng}))
            + sin(radians(${lat})) * sin(radians(s.latitude))
          ))
        )
      ) ASC
      LIMIT ${limit}
    `,
  ["nearby-suburbs"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// Which /deals/[slug] landing pages currently clear MIN_ACTIVE_DEALS, for
// the homepage and footer nav links — computed here rather than inline so
// a page that drops below the threshold stops being linked to (it 404s if
// visited directly; see deals/[slug]/page.tsx) without a code change.
export const getQualifyingLandingPagesCached = unstable_cache(
  async () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const activeFilter = { OR: [{ expiresAt: null }, { expiresAt: { gte: today } }] };
    const counts = await Promise.all(
      LANDING_PAGES.map((def) =>
        prisma.special.count({
          where: { AND: [{ hidden: false, needsReview: false }, landingPageWhere(def), activeFilter] },
        })
      )
    );
    return LANDING_PAGES.filter((_, i) => counts[i] >= MIN_ACTIVE_DEALS);
  },
  ["qualifying-landing-pages"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);

// All visible posts including future-dated ones: the page filters on publishAt
// at render time, so a scheduled article still appears on time.
export const getBlogListCached = unstable_cache(
  () =>
    prisma.blogPost.findMany({
      where: { hidden: false },
      include: { author: { select: { name: true } }, _count: { select: { comments: true } } },
    }),
  ["blog-list"],
  { revalidate: REVALIDATE_SECONDS, tags: ["blog"] }
);

export const getBlogPostCached = unstable_cache(
  async (slugParam: string) => {
    const include = { author: { select: { name: true } } } as const;
    const post = await prisma.blogPost.findUnique({ where: { id: idFromSlug(slugParam) }, include });
    if (post) return post;
    return prisma.blogPost.findUnique({ where: { slug: slugParam }, include });
  },
  ["blog-post"],
  { revalidate: REVALIDATE_SECONDS, tags: ["blog"] }
);

export const getBlogCommentsCached = unstable_cache(
  (blogPostId: string) =>
    prisma.blogComment.findMany({
      where: { blogPostId },
      include: { author: { select: { name: true, _count: { select: { specials: true, comments: true } } } } },
      orderBy: { createdAt: "asc" },
    }),
  ["blog-comments"],
  { revalidate: REVALIDATE_SECONDS, tags: ["blog"] }
);

export const getRelatedSpecialsCached = unstable_cache(
  (title: string) => getRelatedSpecials(title),
  ["related-specials"],
  { revalidate: REVALIDATE_SECONDS, tags: ["specials"] }
);
