import { NextResponse } from "next/server";
import type { NextRequest, NextFetchEvent } from "next/server";
import { matchAiBot } from "@/lib/aiBots";

// Detects known AI-crawler user agents and logs a count, without ever being
// on the critical path of the response: middleware runs on the Edge
// runtime (no Prisma/TCP Postgres access here), so the actual DB write
// happens in /api/bot-log (Node runtime) instead, and event.waitUntil lets
// that fetch finish in the background after the response has already been
// sent — a slow or failed log call can't add latency or break a page load.
export function middleware(request: NextRequest, event: NextFetchEvent) {
  const bot = matchAiBot(request.headers.get("user-agent"));
  if (bot) {
    const path = request.nextUrl.pathname;
    event.waitUntil(
      fetch(new URL("/api/bot-log", request.url), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${process.env.CRON_SECRET}`,
        },
        body: JSON.stringify({ bot, path }),
      }).catch(() => {})
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Everything except static assets and the logging endpoint itself
    // (excluding the latter avoids a pointless self-trigger loop).
    "/((?!_next/static|_next/image|favicon.ico|api/bot-log).*)",
  ],
};
