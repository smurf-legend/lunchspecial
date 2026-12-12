import { Metadata } from "next";
import { getBlogListCached } from "@/lib/cachedQueries";
import BlogCard from "@/components/BlogCard";
import { SITE_URL } from "@/lib/site";
import { blogPostSlug } from "@/lib/slugify";
import { buildBreadcrumbJsonLd, buildLinkListJsonLd, safeJsonLd } from "@/lib/structuredData";

// Previously had no metadata of its own, so it inherited the homepage's
// title/description from the root layout — Google saw two pages saying the
// same thing. See the SEO titles doc.
const title = "Table Talk: Sydney Lunch Guides and Food Stories | LunchSpecial";
const description =
  "Sydney lunch guides and food stories from the LunchSpecial team: where to eat cheap in Surry Hills, hash brown showdowns, 90s Sydney nostalgia and more.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/table-talk" },
  openGraph: { title, description, url: "/table-talk", siteName: "LunchSpecial", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

// This page touches no dynamic API (no searchParams, no getServerSession),
// so Next.js has no automatic signal to render it per-request — without
// this, it gets prerendered once at build time and cached, and a newly
// published/scheduled article won't show up until the next deploy no
// matter what's actually in the database.
export const dynamic = "force-dynamic";

export default async function BlogPage() {
  const now = Date.now();
  const posts = (await getBlogListCached()).filter(
    (p) => !p.publishAt || new Date(p.publishAt).getTime() <= now
  );
  // Sort by when a post actually went live, not when the row was created —
  // otherwise a post scheduled for next week sorts as if it were written
  // today the moment it finally appears. publishAt is null on posts
  // published the old way (pre-scheduling), where createdAt is correct.
  posts.sort(
    (a, b) =>
      new Date(b.publishAt ?? b.createdAt).getTime() - new Date(a.publishAt ?? a.createdAt).getTime()
  );

  const breadcrumbJsonLd = buildBreadcrumbJsonLd([
    { name: "Home", url: SITE_URL },
    { name: "Table Talk", url: `${SITE_URL}/table-talk` },
  ]);
  const itemListJsonLd = buildLinkListJsonLd({
    listName: "Table Talk articles",
    items: posts.map((post) => ({
      url: `${SITE_URL}/table-talk/${blogPostSlug(post)}`,
      name: post.title,
    })),
  });

  return (
    <div className="flex flex-col gap-4">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(itemListJsonLd) }} />
      <div>
        <h1 className="text-2xl font-bold">Table Talk</h1>
        <p className="text-sm text-gray-500">Articles, opinions, and news from the LunchSpecial team.</p>
      </div>

      <div className="flex flex-col gap-3">
        {posts.map((post) => (
          <BlogCard key={post.id} post={post as any} />
        ))}
        {posts.length === 0 && (
          <p className="text-gray-500 text-center py-12">No articles yet — check back soon.</p>
        )}
      </div>
    </div>
  );
}
