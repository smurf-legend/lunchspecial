// Dry-run by default. Flags specials whose headline price (specialPrice or
// priceRangeMin) is a suspiciously low positive number (< $5, excluding the
// already-handled $0 free-add-on case) by setting needsReview + a note,
// which pulls them from every public listing query until an admin clears
// the flag from /kitchen/needs-review (see cachedQueries.ts, page.tsx —
// every public query filters needsReview: false).
//
// IMPORTANT: this is NOT a "safe, run it" script. The one listing it
// currently matches (Spice World Hotpot's "$1 Lobster, Abalone, King Prawn
// & More Daily Special") is a real, legitimate deal — $1 for an add-on
// item with a qualifying order, not a data error — so flagging it would
// hide a correct listing, not fix a broken one. Read scripts/AUDIT.md
// first and personally check each row this prints before ever passing
// --confirm; this exists so the check is repeatable, not because running
// it is the recommended next step.
//
// Usage: npx tsx scripts/flag-price-anomalies.ts [--confirm]
import { prisma } from "../src/lib/prisma";
import { SITE_URL } from "../src/lib/site";
import { specialSlug } from "../src/lib/slugify";

const CONFIRM = process.argv.includes("--confirm");
const THRESHOLD = 5;
const NOTE = `Headline price under $${THRESHOLD} — flagged by scripts/flag-price-anomalies.ts for a human check (is this a standalone lunch price, or an add-on price being read as the deal's price?).`;

async function main() {
  const specials = await prisma.special.findMany({
    where: { hidden: false, needsReview: false },
    select: { id: true, title: true, venueName: true, specialPrice: true, priceRangeMin: true },
  });

  const flagged = specials.filter((s) => {
    const price = s.specialPrice ?? s.priceRangeMin;
    return price != null && price > 0 && price < THRESHOLD;
  });

  console.log(`${CONFIRM ? "Flagging" : "[dry run] Would flag"} ${flagged.length} listing(s) as needsReview:\n`);
  for (const s of flagged) {
    console.log(`- ${s.venueName}: "${s.title}" ($${s.specialPrice ?? s.priceRangeMin}) — ${SITE_URL}/specials/${specialSlug(s)}`);
  }

  if (!CONFIRM) {
    console.log("\nDry run only — no changes made. Re-run with --confirm to apply, after checking each row above.");
    return;
  }

  for (const s of flagged) {
    await prisma.special.update({ where: { id: s.id }, data: { needsReview: true, needsReviewNote: NOTE } });
  }
  console.log(`\nFlagged ${flagged.length} listing(s). Remember to run GET /api/revalidate?warm=1 afterwards.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
