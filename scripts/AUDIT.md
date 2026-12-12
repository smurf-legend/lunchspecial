# Listing audit — 11 Dec 2026

**Update, 12 Dec 2026: finding C (addresses) is resolved.** All 70 listings this
audit flagged now have a real street address in the production database —
backfilled by hand from each venue's own site/listing, plus splitting the two
multi-branch chains (500 Degrees Steakhouse, Ayada Thai) into one listing per
branch with that branch's own address. A fresh check (12 Dec 2026) finds only
2 listings anywhere in the live catalog without a real address: Chargrill
Charlie's 2 chain-wide deals, which are address-less by design (no single
location to point to). Everything below is left as it was written, as a
record of what the audit found before the fix.

Read-only pass over all 559 live specials. Nothing in the database was changed. Where a fix script exists, it's noted below and is dry-run by default; none of them were run.

## Findings

### A. Suspiciously low price (1 listing)
Spice World Hotpot — "Lobster, Abalone, King Prawn & More Daily Special" — $1 — https://lunchspecial.com.au/specials/lobster-abalone-king-prawn-more-daily-special-spice-world-hotpot-cmsav2b0s0001nt5pisohbkvn

Checked the description: this is real. "$1 for a different premium item each day (lobster Mon, abalone Tue, etc.), qualifying order required." It's an add-on price, not the price of a standalone lunch — same pattern as the $0 "Free Soup Base" bug fixed earlier this branch, just positive instead of zero. It already can't become a suburb page's headline "cheapest" price (that logic excludes non-positive prices, and $1 would only win if it were genuinely the cheapest priced item in the suburb, which it isn't here), but it would show up on the new `/deals/under-15` landing page as a technically-true but misleading "under $15" entry.

**Suggested fix:** no code change — this needs a human call, not an automated one. Either leave it (it's an accurate, if unusual, listing), or add a schema flag later (e.g. `isAddOn`) if more of these show up. `scripts/flag-price-anomalies.ts` can flag it (and anything like it) for review, but **do not run it without reading the note above** — flagging this one would hide a correct listing, not fix a broken one.

### B. Stale-date heuristic — 1 false positive, 0 real findings
Checked every live listing's title/description for a year clearly before 2026 (2020–2025) with no `expiresAt` set, since the site has no other way to know a listing like that is stale. One hit: Public Dining Room's "Locals Do Lunch" mentions "2025 Barking Hedge sauvignon blanc" — that's a wine vintage, not a stale deal. False positive, not a real issue. No genuinely stale listings found by this check.

### C. Missing or Maps-link-only addresses — 70 listings (12.5% of live listings)
This is the real finding worth your time. Two groups:

**C1. No address at all — 36 listings.** Full list in the script output (`npx tsx scripts/tmp-audit-rerun.ts` reproduces it — see "Reproducing this audit" below); spot examples: Bondi Trattoria (4 listings), Coogee Bay Hotel (4), Rosehill Bowling Club (9), Ayada Thai (4), Castle Hill RSL (2).

**C2. Address is a Maps share link, not a real street address — 34 listings.** Per the existing site convention (Maps share links don't resolve programmatically and are hidden from display), these show no address anywhere a visitor can see one. Examples: Surry Hills Hotel, Glebe Hotel (3 listings), Terrace Bistro Club Central Menai (5), Sando Ko (7), The Club Hotel Mount Druitt (4).

**Suggested fix:** this needs the real street address for each venue — not something a script can safely infer. No automated fix is appropriate here; it's a backfill task. I didn't build a script for it because "look up 70 real addresses" isn't a dry-run-able operation, but if useful I can turn the list above into a spreadsheet/CSV for whoever does the lookups.

### D. Duplicate listings — 0 (false alarm, corrected)
My first pass flagged 14 groups (same venue + same title) as possible duplicates — but every one turned out to be the same chain's different branches, each with its own real address (e.g. Rashays' "Weekday Lunch Special — Choice of 6 Mains" appears 18 times because Rashays has 18 NSW locations, not because it was posted 18 times by mistake). Re-checked requiring venue + title + address to all match: zero real duplicates. Nothing to fix.

### E. No hours set (startTime/endTime both null) — 200 listings
Informational only. Most of these look like genuine all-day deals where the submitter correctly left hours blank, not a data gap — not treating this as a problem.

### F. availableDays empty — 0
Every live listing has a usable days value (even if it's just the default Mon–Fri). Nothing to fix.

### G. Currently past expiresAt but still live — 15 listings
This is **by design**, not a bug: suburb pages (and the ones added on this branch) show expired deals marked "Expired" at the bottom rather than hiding them, per the suburb-copy work earlier this session. Listed for awareness only; no action needed. Oldest: WEST HQ's lobster special (expired 31 Jul 2026), Antica Dining's July discount (expired 31 Jul 2026).

## Reproducing this audit
The scripts that generated these numbers were scratch/read-only and removed after use (`scripts/tmp-audit/`). The one kept script, `scripts/flag-price-anomalies.ts`, is described under finding A above — dry-run by default, not run.

## Bottom line
The catalog is in good shape. The one real, actionable gap is addresses (finding C): 70 listings, about 1 in 8, have no usable address. Everything else either checked out clean (duplicates, availableDays) or is working as intended (expired-but-shown, no-hours-for-all-day-deals). No data was changed.
