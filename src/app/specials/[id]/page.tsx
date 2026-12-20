import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import FavoriteButton from "@/components/FavoriteButton";
import CommentThread from "@/components/CommentThread";
import Link from "next/link";
import { isExpired, formatExpiry } from "@/lib/dealStatus";
import { googleMapsUrl, isMapsLink } from "@/lib/mapsLink";
import ContributorBadge from "@/components/ContributorBadge";
import LinkifiedText from "@/components/LinkifiedText";
import DeleteSpecialButton from "@/components/DeleteSpecialButton";
import DuplicateSpecialButton from "@/components/DuplicateSpecialButton";
import SpecialGallery from "@/components/SpecialGallery";
import SpecialVideos from "@/components/SpecialVideos";
import ShareButton from "@/components/ShareButton";
import { buildCommentTree } from "@/lib/commentTree";
import { idFromSlug, specialSlug } from "@/lib/slugify";
import { SITE_URL } from "@/lib/site";
import { buildOfferJsonLd, buildBreadcrumbJsonLd, safeJsonLd } from "@/lib/structuredData";
import { formatPrice, shortDealName, formatAvailableDays, formatHoursRange } from "@/lib/dealSeo";
import {
  getSpecialDetailCached,
  getSpecialCommentsCached,
  getSameChainRowsCached,
  getSameVenueSpecialsCached,
} from "@/lib/cachedQueries";

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const special = await getSpecialDetailCached(idFromSlug(params.id));
  if (!special || special.hidden || special.needsReview) return {};

  const canonical = `/specials/${specialSlug(special)}`;
  const suburbList = special.suburbs.map((s) => s.suburb);
  const primarySuburb = suburbList[0];
  // "{Venue} {Suburb}" per the SEO titles doc — chain-wide deals have no
  // single suburb to lead with, so just the venue name carries the title.
  const venueLabel = special.chainWide
    ? special.venueName
    : primarySuburb
    ? `${special.venueName} ${primarySuburb.name}`
    : special.venueName;

  // specialPrice === 0 is a free add-on (e.g. "Free Soup Base with Hotpot
  // Order"), not a priced deal — "$0" read as broken rather than free, and
  // the deal's own title already says "Free", so this is treated the same
  // as having no single price to report rather than forced into formatPrice.
  const priceText =
    special.specialPrice != null && special.specialPrice !== 0
      ? formatPrice(special.specialPrice)
      : special.discountPercent != null
      ? `${special.discountPercent}% off`
      : special.priceRangeMin != null && special.priceRangeMax != null
      ? `${formatPrice(special.priceRangeMin)}–${formatPrice(special.priceRangeMax)}`
      : null;

  const shortName = shortDealName(special.title, special.venueName);
  const days = formatAvailableDays(special.availableDays);

  // Fallbacks per the doc: drop ", {days}" first, then drop the price,
  // then hard-truncate at a word boundary — in that order, to stay at or
  // under 60 characters.
  let title = priceText ? `${venueLabel}: ${priceText} ${shortName}, ${days}` : `${venueLabel}: ${shortName}, ${days}`;
  if (title.length > 60) {
    title = priceText ? `${venueLabel}: ${priceText} ${shortName}` : `${venueLabel}: ${shortName}`;
  }
  if (title.length > 60) {
    const truncated = title.slice(0, 60);
    const lastSpace = truncated.lastIndexOf(" ");
    title = lastSpace > 40 ? truncated.slice(0, lastSpace) : truncated;
  }

  const hours = formatHoursRange(special.startTime, special.endTime);
  const street = special.address && !isMapsLink(special.address) ? special.address : null;
  const suburbName = special.chainWide ? null : primarySuburb?.name;

  // "written fresh, not the poster's raw text" (per the doc) only really
  // applies to the lead sentence below — special.description is still the
  // poster's own text, now with price/venue/address/days/hours added ahead
  // of it instead of being the entire description on its own.
  const description = [
    `${priceText ? `${priceText} ` : ""}${special.title.toLowerCase()} at ${special.venueName}${
      street ? `, ${street}` : ""
    }${suburbName ? ` ${suburbName}` : ""}.`,
    `${days}.`,
    hours ? `${hours}.` : null,
    special.description,
    special.url ? "See the menu." : null,
  ]
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: "LunchSpecial",
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function SpecialDetailPage({ params }: { params: { id: string } }) {
  const session = await getServerSession(authOptions);
  const isAdmin = (session?.user as any)?.role === "admin";
  const id = idFromSlug(params.id);

  const userId = (session?.user as any)?.id as string | undefined;

  const [special, flatComments, favorite] = await Promise.all([
    getSpecialDetailCached(id),
    // Fetched flat (not nested) since replies can nest to any depth — the
    // tree is assembled in commentTree.ts instead of a fixed-depth include.
    getSpecialCommentsCached(id),
    userId ? prisma.favorite.findUnique({ where: { userId_specialId: { userId, specialId: id } } }) : null,
  ]);

  if (!special) notFound();
  const isAuthor = userId != null && special.authorId === userId;
  // Hidden or not-yet-reviewed specials 404 for everyone except admins and
  // the post's own author, who see a banner below instead — the row still
  // exists so it can be reviewed/unhidden (or fixed up and resubmitted)
  // later. needsReview means "not yet confirmed accurate," so it stays
  // unpublished the same way a hidden special does, just for a different
  // reason — clearing the flag in /kitchen/needs-review is what makes it live.
  if ((special.hidden || special.needsReview) && !isAdmin && !isAuthor) notFound();

  // Send old bare-id links and stale slugs (e.g. after a title edit) to the
  // current canonical URL, so there's only ever one indexable address per special.
  const canonical = specialSlug(special);
  if (params.id !== canonical) redirect(`/specials/${canonical}`);

  const commentTree = buildCommentTree(flatComments);

  const discount =
    special.usualPrice && special.specialPrice != null && special.usualPrice > special.specialPrice
      ? Math.round(100 - (special.specialPrice / special.usualPrice) * 100)
      : null;
  const expired = isExpired(special.expiresAt);
  const suburbList = special.suburbs.map((s) => s.suburb);
  const primarySuburb = suburbList[0];
  const chainWide = special.chainWide;

  // Other physical locations of the same chain — e.g. Osso or Park Bong Sook,
  // which get one Special row per address rather than one row covering every
  // suburb (better for local SEO: each location gets its own indexable,
  // suburb-specific page instead of one generic page diluted across several
  // suburbs). Matched by sharing this special's source url with a different
  // address, since venueName formatting for the location suffix isn't
  // consistent across venues (some use "(Suburb)", some just append the
  // suburb, some don't differ at all). Only looked up for single-address
  // rows — chainWide and already-multi-suburb rows don't need it.
  const sameChainRows =
    !chainWide && suburbList.length <= 1 && special.url
      ? await getSameChainRowsCached(special.url, special.id)
      : [];
  // Dedupe to one row per distinct other address — a chain location often has
  // more than one Special (e.g. a "2 Courses" and "3 Courses" row), and this
  // link should only ever list each physical location once.
  const otherLocations = Array.from(
    new Map(
      sameChainRows
        .filter((s) => s.address && s.address !== special.address)
        .map((s) => [s.address, s])
    ).values()
  );

  // Other specials at this exact physical venue — e.g. The Flynn's separate
  // Monday/Tuesday/Wednesday/Thursday Special rows, or Elements' "2 Courses"
  // and "3 Courses" pair. Matched on venueName + address both equal (not
  // just venueName) so two unrelated venues that happen to share a name
  // don't get cross-linked. Requires a real address to match on — without
  // one there's no reliable way to confirm it's the same physical place.
  const sameVenueSpecials = special.address
    ? await getSameVenueSpecialsCached(special.venueName, special.address, special.id)
    : [];

  const offerJsonLd = buildOfferJsonLd({
    url: `${SITE_URL}/specials/${canonical}`,
    title: special.title,
    description: special.description,
    venueName: special.venueName,
    imageUrl: special.imageUrl,
    specialPrice: special.specialPrice,
    discountPercent: special.discountPercent,
    priceRangeMin: special.priceRangeMin,
    priceRangeMax: special.priceRangeMax,
    expiresAt: special.expiresAt,
    expired,
    locationName: chainWide ? "All locations" : primarySuburb?.name,
    address:
      !chainWide && suburbList.length <= 1 && special.address && !isMapsLink(special.address) && primarySuburb
        ? {
            streetAddress: special.address,
            suburb: primarySuburb.name,
            postcode: primarySuburb.postcode,
            state: primarySuburb.state,
          }
        : null,
    upvoteCount: special.upvoteCount,
    downvoteCount: special.downvoteCount,
  });

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    ...(primarySuburb
      ? [{ name: primarySuburb.name, url: `${SITE_URL}/suburbs/${primarySuburb.slug}` }]
      : []),
    { name: special.title, url: `${SITE_URL}/specials/${canonical}` },
  ]);

  return (
    <div className="flex flex-col gap-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(offerJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />

      {special.hidden && isAdmin && (
        <div className="bg-gray-800 text-white rounded-lg px-4 py-3 text-sm font-medium">
          This special is hidden — only admins can see it.{" "}
          <Link href={`/kitchen/specials/${special.id}/edit`} className="underline">
            Manage
          </Link>
        </div>
      )}

      {special.hidden && !isAdmin && isAuthor && (
        <div className="bg-gray-800 text-white rounded-lg px-4 py-3 text-sm font-medium">
          This special is hidden by moderation — only you can see it. You can still edit it below.
        </div>
      )}

      {special.needsReview && isAdmin && (
        <div className="bg-gray-800 text-white rounded-lg px-4 py-3 text-sm font-medium">
          This special is pending review — only admins can see it.{" "}
          <Link href="/kitchen/needs-review" className="underline">
            Review queue
          </Link>
        </div>
      )}

      {special.needsReview && !isAdmin && isAuthor && (
        <div className="bg-gray-800 text-white rounded-lg px-4 py-3 text-sm font-medium">
          This special is pending review before it goes live — only you can see it. You can still
          edit it below.
        </div>
      )}

      {expired && (
        <div className="bg-gray-100 border border-gray-300 text-gray-700 rounded-lg px-4 py-3 text-sm font-medium">
          This deal expired on {formatExpiry(special.expiresAt!)} — it may no longer be available.
        </div>
      )}

      <div className={`bg-white rounded-lg border p-6 flex gap-5 ${expired ? "opacity-70" : ""}`}>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl font-bold">{special.title}</h1>
            {special.greatValue && (
              <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-medium">
                💎 Everyday Value
              </span>
            )}
            {special.membersOnly && (
              <span className="bg-purple-100 text-purple-700 px-2 py-0.5 rounded text-xs font-medium">
                🔒 Membership Required
              </span>
            )}
            {special.deliveryAvailable && (
              <span className="bg-teal-100 text-teal-700 px-2 py-0.5 rounded text-xs font-medium">
                🛵 Delivery Available
              </span>
            )}
            {special.takeawayOnly && (
              <span className="bg-orange-100 text-orange-700 px-2 py-0.5 rounded text-xs font-medium">
                🥡 Takeaway Only
              </span>
            )}
            {special.studentDeal && (
              <span className="bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded text-xs font-medium">
                🎓 Student{special.studentIdRequired ? " (ID required)" : ""}
              </span>
            )}
            {expired ? (
              <span className="bg-gray-200 text-gray-600 px-2 py-0.5 rounded text-xs font-medium">
                Expired
              </span>
            ) : (
              special.expiresAt && (
                <span className="bg-amber-100 text-amber-700 px-2 py-0.5 rounded text-xs font-medium">
                  Ends {formatExpiry(special.expiresAt)}
                </span>
              )
            )}
            <FavoriteButton specialId={special.id} initialFavorited={!!favorite} />
            <ShareButton url={`${SITE_URL}/specials/${canonical}`} title={`${special.title} — ${special.venueName}`} />
            {isAdmin && (
              <>
                <Link
                  href={`/kitchen/specials/${special.id}/edit`}
                  className="text-xs px-2 py-1 rounded-full font-medium border shrink-0 bg-gray-800 text-white border-gray-800"
                >
                  ✏️ Edit
                </Link>
                <DuplicateSpecialButton specialId={special.id} />
                <DeleteSpecialButton specialId={special.id} title={special.title} />
              </>
            )}
            {isAuthor && !isAdmin && (
              <>
                <Link
                  href={`/specials/${special.id}/edit`}
                  className="text-xs px-2 py-1 rounded-full font-medium border shrink-0 bg-gray-800 text-white border-gray-800"
                >
                  ✏️ Edit
                </Link>
                <DeleteSpecialButton specialId={special.id} title={special.title} apiBase="/api/specials" />
              </>
            )}
          </div>

          <div className="flex items-center gap-3 mt-1.5 flex-wrap">
            {special.specialPrice != null ? (
              <span className="font-bold text-green-700 text-3xl">
                ${special.specialPrice.toFixed(2)}
              </span>
            ) : special.discountPercent != null ? (
              <span className="bg-green-100 text-green-700 px-3 py-1 rounded-lg text-2xl font-bold">
                {special.discountPercent}% off
              </span>
            ) : (
              special.priceRangeMin != null &&
              special.priceRangeMax != null && (
                <span className="font-bold text-green-700 text-3xl">
                  ${special.priceRangeMin.toFixed(2)}–${special.priceRangeMax.toFixed(2)}
                </span>
              )
            )}
            {special.usualPrice != null && (
              <span className="line-through text-gray-400 text-lg">
                ${special.usualPrice.toFixed(2)}
              </span>
            )}
            {discount != null && (
              <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded text-xs font-medium">
                {discount}% off
              </span>
            )}
          </div>

          <p className="text-sm text-gray-500 mt-1 flex items-center gap-1.5 flex-wrap">
            Posted by {special.author.name}
            <ContributorBadge
              specials={special.author._count.specials}
              comments={special.author._count.comments}
            />
            <span>· {new Date(special.createdAt).toLocaleDateString()}</span>
          </p>

          <SpecialGallery
            images={[special.imageUrl, ...special.extraImageUrls].filter((u): u is string => !!u)}
            alt={special.title}
          />

          <p className="mt-4 text-gray-800 whitespace-pre-line"><LinkifiedText text={special.description} /></p>

          <div className="flex items-center gap-3 mt-4 text-sm flex-wrap">
            <span className="font-medium">{special.venueName}</span>
            {chainWide ? (
              <span className="text-gray-600">📍 All Stores</span>
            ) : suburbList.length > 1 ? (
              // Multiple branches but only one address/map link was captured
              // — a single pin next to one suburb name implied it was the
              // only (or "the") location, which was misleading. The full
              // suburb list is already shown below, so just flag there's
              // more than one here rather than repeating it.
              <span className="text-gray-600">📍 Multiple locations ({suburbList.length})</span>
            ) : (
              <>
                <a
                  href={googleMapsUrl(special.venueName, special.address, primarySuburb.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Open ${special.venueName} in Google Maps`}
                  className="text-gray-600 hover:text-orange-600"
                >
                  📍
                </a>
                <Link
                  href={`/?suburb=${primarySuburb.slug}`}
                  className="text-gray-600 hover:text-orange-600"
                >
                  {primarySuburb.name}
                </Link>
              </>
            )}
            {suburbList.length <= 1 && special.address && !isMapsLink(special.address) && (
              <span className="text-gray-500">{special.address}</span>
            )}
            {!isAdmin && (
              <Link
                href={`/specials/${special.id}/claim`}
                className="text-gray-400 hover:text-orange-600 underline decoration-dotted"
              >
                Run this venue? Claim this listing
              </Link>
            )}
          </div>

          {chainWide && (
            <p className="text-sm text-gray-500 mt-2">
              Available at most {special.venueName} locations across Sydney — participation may vary by store.
            </p>
          )}

          {!chainWide && suburbList.length > 1 && (
            <p className="text-sm text-gray-500 mt-2">
              Available in {suburbList.length} suburbs:{" "}
              {suburbList.slice(0, 12).map((s, i) => (
                <span key={s.slug}>
                  <Link href={`/suburbs/${s.slug}`} className="text-gray-600 hover:text-orange-600 underline">
                    {s.name}
                  </Link>
                  {i < Math.min(suburbList.length, 12) - 1 ? ", " : ""}
                </span>
              ))}
              {suburbList.length > 12 && (
                <span className="text-gray-400"> and {suburbList.length - 12} more</span>
              )}
            </p>
          )}

          {sameVenueSpecials.length > 0 && (
            <p className="text-sm text-gray-500 mt-2">
              More at {special.venueName}:{" "}
              {sameVenueSpecials.map((s, i) => (
                <span key={s.id}>
                  <Link
                    href={`/specials/${specialSlug({ id: s.id, title: s.title, venueName: special.venueName })}`}
                    className="text-gray-600 hover:text-orange-600 underline"
                  >
                    {s.title}
                  </Link>
                  {i < sameVenueSpecials.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}

          {otherLocations.length > 0 && (
            <p className="text-sm text-gray-500 mt-2">
              Also available in:{" "}
              {otherLocations.map((loc, i) => (
                <span key={loc.id}>
                  <Link
                    href={`/specials/${specialSlug({ id: loc.id, title: special.title, venueName: special.venueName })}`}
                    className="text-gray-600 hover:text-orange-600 underline"
                  >
                    {loc.suburbs[0]?.suburb.name ?? "another location"}
                  </Link>
                  {i < otherLocations.length - 1 ? ", " : ""}
                </span>
              ))}
            </p>
          )}

          {special.couponCode && (
            <p className="text-sm mt-2">
              Code:{" "}
              <span className="bg-gray-100 px-2 py-0.5 rounded font-mono font-medium text-gray-800">
                {special.couponCode}
              </span>
            </p>
          )}

          <p className="text-sm text-gray-500 mt-2">
            Available {special.availableDays}
            {special.startTime && special.endTime && ` · ${special.startTime}–${special.endTime}`}
          </p>

          <div className="flex gap-2 mt-3 flex-wrap">
            {special.categories.map((c) => (
              <Link
                key={c.category.slug}
                href={`/?category=${c.category.slug}`}
                className="text-xs bg-gray-100 px-2 py-0.5 rounded text-gray-600 hover:bg-gray-200"
              >
                {c.category.name}
              </Link>
            ))}
          </div>

          {special.url && (
            <a
              href={special.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-block mt-5 bg-orange-600 text-white px-5 py-2 rounded font-medium"
            >
              View menu / link →
            </a>
          )}
        </div>
      </div>

      <SpecialVideos urls={special.videoUrls} />

      <div className="bg-white rounded-lg border p-6">
        <CommentThread
          commentsEndpoint={`/api/specials/${special.id}/comments`}
          reactEndpointBase="/api/comments"
          comments={commentTree as any}
        />
      </div>
    </div>
  );
}
