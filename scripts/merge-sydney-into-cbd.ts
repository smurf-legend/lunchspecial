// One-off data migration: merges the "Sydney" suburb into "Sydney CBD"
// (slug "cbd"). Someone searching "Sydney" means the whole city, not
// specifically the CBD, so /suburbs/sydney now permanently redirects to
// the homepage instead of to /suburbs/cbd (see next.config.js) — this
// script is what makes that redirect safe to ship: without it, the CBD
// deals that were tagged "Sydney" would simply disappear from any suburb
// page once /suburbs/sydney stops being reachable.
//
// What it does, in order:
//   1. Renames the "cbd" suburb's display name to "Sydney CBD" (the title/
//      heading already read "Sydney CBD" via a code-level override in
//      suburbs/[slug]/page.tsx regardless of this — this makes it true in
//      the data too, for every other place that reads suburb.name
//      directly, e.g. the 📍 badge on SpecialCard).
//   2. Re-points every Special currently tagged "Sydney" to "cbd" instead
//      (expected to be the three CBD venues: Jackalberry, Buza Chicken &
//      Pocha, Fullerton Hotel Sydney — found by querying the join table,
//      not hardcoded by name, so it also catches anything else posted to
//      "Sydney" since this was written).
//   3. Deletes the now-empty "sydney" suburb row.
//
// Chargrill Charlie's two deals are chainWide with no suburb at all
// (special.suburbs = [], chainWide = true) — they were never tagged
// "Sydney" or "CBD" and this script doesn't touch them. See the bottom of
// this file for how the app treats a deal with no suburb.
//
// Defaults to a dry run that only prints what it would do. Nothing is
// written to the database unless --confirm is passed.
//
//   npx tsx scripts/merge-sydney-into-cbd.ts          # dry run
//   npx tsx scripts/merge-sydney-into-cbd.ts --confirm # actually writes
//
// Do not run this against the production database without the user's
// go-ahead — it renames a suburb, reassigns specials, and deletes a row.

import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const CBD_SLUG = "cbd";
const CBD_DISPLAY_NAME = "Sydney CBD";
const SYDNEY_SLUG = "sydney";

async function main() {
  const confirm = process.argv.includes("--confirm");

  const [cbd, sydney] = await Promise.all([
    prisma.suburb.findUnique({ where: { slug: CBD_SLUG } }),
    prisma.suburb.findUnique({ where: { slug: SYDNEY_SLUG } }),
  ]);

  if (!cbd) throw new Error(`No suburb with slug "${CBD_SLUG}" — nothing to merge into.`);
  if (!sydney) {
    console.log(`No suburb with slug "${SYDNEY_SLUG}" found — already merged, or never existed. Nothing to do.`);
    return;
  }

  const sydneySpecials = await prisma.specialSuburb.findMany({
    where: { suburbId: sydney.id },
    include: { special: { select: { id: true, title: true, venueName: true, address: true } } },
  });

  // Specials already tagged for both suburbs (unlikely, but possible if
  // someone manually added "cbd" too) don't need a new join row, just the
  // old one removed.
  const alreadyInCbd = await prisma.specialSuburb.findMany({
    where: { suburbId: cbd.id, specialId: { in: sydneySpecials.map((s) => s.specialId) } },
    select: { specialId: true },
  });
  const alreadyInCbdIds = new Set(alreadyInCbd.map((s) => s.specialId));

  console.log(`Suburb "cbd" currently named: "${cbd.name}" -> will become "${CBD_DISPLAY_NAME}"`);
  console.log(`Specials tagged "Sydney" to move to "cbd" (${sydneySpecials.length}):`);
  for (const row of sydneySpecials) {
    console.log(`  - ${row.special.venueName}: ${row.special.title} (${row.special.address ?? "no address"})`);
  }
  console.log(`Suburb "sydney" (id ${sydney.id}) will be deleted once it has no specials left.`);

  if (!confirm) {
    console.log("\nDry run only — no changes written. Re-run with --confirm to apply.");
    return;
  }

  await prisma.$transaction(async (tx) => {
    await tx.suburb.update({ where: { id: cbd.id }, data: { name: CBD_DISPLAY_NAME } });

    for (const row of sydneySpecials) {
      if (!alreadyInCbdIds.has(row.specialId)) {
        await tx.specialSuburb.create({ data: { specialId: row.specialId, suburbId: cbd.id } });
      }
      await tx.specialSuburb.delete({ where: { specialId_suburbId: { specialId: row.specialId, suburbId: sydney.id } } });
    }

    const remaining = await tx.specialSuburb.count({ where: { suburbId: sydney.id } });
    if (remaining > 0) {
      // Shouldn't happen — every row fetched above was just reassigned —
      // but refuses to delete a suburb that still has specials rather than
      // silently cascade-deleting those join rows.
      throw new Error(`Refusing to delete "sydney" suburb: ${remaining} special(s) still reference it.`);
    }

    await tx.suburb.delete({ where: { id: sydney.id } });
  });

  console.log("\nDone: cbd renamed, specials moved, sydney suburb deleted.");
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

// How the app handles a deal with no suburb at all (chainWide, e.g.
// Chargrill Charlie's):
//
// Special.chainWide is an independent boolean, not derived from having zero
// suburbs — a chainWide special simply has no rows in the SpecialSuburb
// join table. It's picked up two ways, both by that flag rather than by
// location:
//   - The homepage's default (unfiltered) feed shows every special
//     regardless of suburb, so chainWide deals appear there like anything
//     else. When the homepage *is* filtered by a suburb/location, the query
//     explicitly ORs in `{ chainWide: true }` alongside the suburb match
//     (see the `and.push` block in src/app/page.tsx), so chainWide deals
//     still show up even for a suburb search.
//   - Every suburb page's own query (getSuburbSpecialsCached in
//     cachedQueries.ts) does the same OR, so a chainWide deal appears on
//     every suburb's page, not just one.
// Net effect: a deal with no suburb isn't hidden anywhere, it's just not
// tied to one specific suburb page — it shows up site-wide instead of
// locally. Leaving Chargrill Charlie's with no suburb (rather than forcing
// it onto "cbd" or anywhere else) is exactly what keeps it showing on the
// homepage and every suburb page, without implying it's a CBD-only deal.
