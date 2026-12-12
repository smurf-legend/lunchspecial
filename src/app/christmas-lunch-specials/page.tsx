import { Metadata } from "next";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import SpecialCard from "@/components/SpecialCard";
import { SITE_URL } from "@/lib/site";
import { buildBreadcrumbJsonLd, buildDealListJsonLd, safeJsonLd } from "@/lib/structuredData";
import { specialSlug } from "@/lib/slugify";
import { getHomeSpecialsCached } from "@/lib/cachedQueries";
import { getHolidayWindow } from "@/lib/holidayWindow";
import { MIN_ACTIVE_DEALS } from "@/lib/dealLandingPages";

const PAGE_SIZE = 20;
const ORDER_BY = [{ score: "desc" }, { createdAt: "desc" }] as const;

// Only deals expected to still be running for the whole break, not ones that
// happen to be live today but expire before it's over — a special that ends
// Dec 20 has no business on a page about what's open over Christmas.
// expiresAt: null (the common case — see schema.prisma) always qualifies.
function holidayWhere(chainWide: boolean) {
  const { end } = getHolidayWindow();
  return {
    AND: [
      { hidden: false, needsReview: false, chainWide },
      { OR: [{ expiresAt: null }, { expiresAt: { gte: end } }] },
    ],
  };
}

async function activeCount() {
  const [local, chainWide] = await Promise.all([
    getHomeSpecialsCached(holidayWhere(false), ORDER_BY, 0, PAGE_SIZE),
    getHomeSpecialsCached(holidayWhere(true), ORDER_BY, 0, 10),
  ]);
  return local.totalMatching + chainWide.totalMatching;
}

export async function generateMetadata(): Promise<Metadata> {
  const { rangeLabel, endLabel } = getHolidayWindow();
  const count = await activeCount();
  const canonical = "/christmas-lunch-specials";
  let title = `Lunch Specials Open Over ${rangeLabel} in Sydney | LunchSpecial`;
  if (title.length > 60) title = `Lunch Specials Open Over the Break in Sydney | LunchSpecial`;
  const description = `${count} Sydney lunch specials expected to keep running through ${endLabel}, checked by hand. Venue hours can change over the break, so confirm before you go.`;

  return {
    title,
    description,
    alternates: { canonical },
    robots: count < MIN_ACTIVE_DEALS ? { index: false, follow: true } : undefined,
    openGraph: { title, description, url: canonical, siteName: "LunchSpecial", type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function ChristmasLunchSpecialsPage({
  searchParams,
}: {
  searchParams: { page?: string };
}) {
  const { rangeLabel, endLabel } = getHolidayWindow();
  const count = await activeCount();
  const page = Math.max(1, parseInt(searchParams.page ?? "1", 10) || 1);

  const session = await getServerSession(authOptions);
  const userId = (session?.user as any)?.id as string | undefined;

  const [{ specials: localSpecials, totalMatching: localTotal }, { specials: chainWideSpecials }, favorites] =
    await Promise.all([
      getHomeSpecialsCached(holidayWhere(false), ORDER_BY, (page - 1) * PAGE_SIZE, PAGE_SIZE),
      getHomeSpecialsCached(holidayWhere(true), ORDER_BY, 0, 10),
      userId ? prisma.favorite.findMany({ where: { userId }, select: { specialId: true } }) : [],
    ]);
  const favoritedIds = new Set(favorites.map((f) => f.specialId));

  const heading = `Lunch Specials Open Over ${rangeLabel} in Sydney`;
  const totalPages = Math.max(1, Math.ceil(localTotal / PAGE_SIZE));

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: heading, url: `${SITE_URL}/christmas-lunch-specials` },
  ]);
  const itemListJsonLd = buildDealListJsonLd({
    listName: heading,
    deals: [...localSpecials, ...chainWideSpecials].map((special) => ({
      url: `${SITE_URL}/specials/${specialSlug(special)}`,
      name: special.title,
      venueName: special.venueName,
      price: special.specialPrice,
      priceRangeMin: special.priceRangeMin,
      priceRangeMax: special.priceRangeMax,
    })),
  });

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }} />
      <h1 className="text-xl font-bold mb-1">{heading}</h1>
      <p className="text-sm text-gray-500 mb-3">
        {count} lunch specials expected to keep running through {endLabel}, checked by hand.
      </p>

      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900 mb-4">
        Venues often change their trading hours over the Christmas and New Year break — call ahead or check
        their socials before you go.
      </div>

      <div className="flex flex-col gap-3">
        {localSpecials.map((special) => (
          <SpecialCard
            key={special.id}
            special={special as any}
            isFavorited={favoritedIds.has(special.id)}
          />
        ))}
      </div>

      {totalPages > 1 && (
        <div className="flex justify-between items-center mt-4 text-sm">
          {page > 1 ? (
            <a href={`/christmas-lunch-specials?page=${page - 1}`} className="text-orange-600 hover:underline">
              ← Previous
            </a>
          ) : (
            <span />
          )}
          <span className="text-gray-400">
            Page {page} of {totalPages}
          </span>
          {page < totalPages ? (
            <a href={`/christmas-lunch-specials?page=${page + 1}`} className="text-orange-600 hover:underline">
              Next →
            </a>
          ) : (
            <span />
          )}
        </div>
      )}

      {chainWideSpecials.length > 0 && (
        <div className="mt-8">
          <h2 className="text-sm font-semibold text-gray-500 mb-2">Available at every location</h2>
          <div className="flex flex-col gap-3">
            {chainWideSpecials.map((special) => (
              <SpecialCard key={special.id} special={special as any} isFavorited={favoritedIds.has(special.id)} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
