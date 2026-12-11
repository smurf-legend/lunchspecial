// Formatting helpers for /specials/[id] page titles and descriptions — see
// the SEO titles doc. Isolated here (rather than inline in the page) since
// the same price/days/hours formatting could plausibly be reused by the
// weekly digest or an og:image later.

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
const ALL_WEEK = [...WEEKDAYS, "Sat", "Sun"];
const DAY_NAMES: Record<string, string> = {
  Mon: "Monday",
  Tue: "Tuesday",
  Wed: "Wednesday",
  Thu: "Thursday",
  Fri: "Friday",
  Sat: "Saturday",
  Sun: "Sunday",
};

// Whole dollars when the price has no cents (matches the doc's "$25", not
// "$25.00"); keeps the cents otherwise (e.g. "$11.90").
export function formatPrice(price: number): string {
  return price % 1 === 0 ? `$${price}` : `$${price.toFixed(2)}`;
}

// Strips a repeated venue-name prefix from a deal title, e.g. "Sando Ko:
// Cheese Toastie" at venue "Sando Ko" becomes "Cheese Toastie" — avoids
// saying the venue name twice in a title that already leads with it.
export function shortDealName(title: string, venueName: string): string {
  for (const sep of [": ", " - ", " – ", " "]) {
    const prefix = `${venueName}${sep}`;
    if (title.toLowerCase().startsWith(prefix.toLowerCase())) {
      return title.slice(prefix.length);
    }
  }
  return title;
}

// "Mon,Tue,Wed,Thu,Fri" -> "Mon–Fri"; all 7 -> "7 days"; a single day ->
// "Thursdays"; anything else (an odd combination) is just listed as posted.
export function formatAvailableDays(availableDays: string): string {
  const days = availableDays.split(",").map((d) => d.trim()).filter(Boolean);
  if (days.length === ALL_WEEK.length && ALL_WEEK.every((d) => days.includes(d))) return "7 days";
  if (days.length === WEEKDAYS.length && WEEKDAYS.every((d) => days.includes(d))) return "Mon–Fri";
  if (days.length === 1) return `${DAY_NAMES[days[0]] ?? days[0]}s`;
  return days.join(", ");
}

// "11:30" -> "11:30am", "14:00" -> "2pm" — drops ":00" minutes, matching how
// hours already read elsewhere on the site (e.g. "11:30am–3pm").
function formatTime12h(time: string): string {
  const [hStr, mStr] = time.split(":");
  let hour = parseInt(hStr, 10);
  const period = hour >= 12 ? "pm" : "am";
  hour = hour % 12 || 12;
  return mStr && mStr !== "00" ? `${hour}:${mStr}${period}` : `${hour}${period}`;
}

export function formatHoursRange(startTime?: string | null, endTime?: string | null): string | null {
  if (!startTime || !endTime) return null;
  return `${formatTime12h(startTime)}–${formatTime12h(endTime)}`;
}
