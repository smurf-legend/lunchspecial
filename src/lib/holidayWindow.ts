// This year's Christmas/January holiday window, computed from the current
// date rather than hardcoded, so the /christmas-lunch-specials page keeps
// working next year (and every year after) with no code change. The window
// is Dec 1 through Jan 31 of whichever December/January pair is current or
// next — e.g. run this on 2026-12-12 and it's Dec 2026 - Jan 2027; run it on
// 2027-01-15 and it's still that same Dec 2026 - Jan 2027 window.
export function getHolidayWindow(now = new Date()) {
  const decemberYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
  const start = new Date(decemberYear, 11, 1);
  const end = new Date(decemberYear + 1, 0, 31, 23, 59, 59, 999);
  const endLabel = end.toLocaleDateString("en-AU", { day: "numeric", month: "long", year: "numeric" });
  const rangeLabel = `Christmas ${decemberYear} and January ${decemberYear + 1}`;
  return { start, end, endLabel, rangeLabel };
}
