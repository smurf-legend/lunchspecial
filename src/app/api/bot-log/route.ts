import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { AI_BOT_USER_AGENTS } from "@/lib/aiBots";

// POST /api/bot-log — increments today's (bot, path) hit count. Called only
// from middleware.ts, fire-and-forget via waitUntil, so a slow or failed
// write here never delays the page response it was triggered by. Requires
// the shared CRON_SECRET, same as /api/revalidate, so this can't be used to
// pad another bot's numbers from outside.
export async function POST(req: NextRequest) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);
  const bot = typeof body?.bot === "string" ? body.bot : null;
  const path = typeof body?.path === "string" ? body.path.slice(0, 500) : null;
  if (!bot || !path || !(AI_BOT_USER_AGENTS as readonly string[]).includes(bot)) {
    return NextResponse.json({ error: "Invalid bot/path" }, { status: 400 });
  }

  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);

  await prisma.botVisit.upsert({
    where: { bot_path_date: { bot, path, date } },
    create: { bot, path, date, count: 1 },
    update: { count: { increment: 1 } },
  });

  return NextResponse.json({ ok: true });
}
