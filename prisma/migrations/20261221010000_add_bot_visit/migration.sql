-- CreateTable
CREATE TABLE "BotVisit" (
    "id" TEXT NOT NULL,
    "bot" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "BotVisit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "BotVisit_date_idx" ON "BotVisit"("date");

-- CreateIndex
CREATE UNIQUE INDEX "BotVisit_bot_path_date_key" ON "BotVisit"("bot", "path", "date");
