// Known AI-crawler user-agent substrings. Matched with a plain substring
// test (not word-boundary/regex) since real UA strings vary in format
// around the token but always contain it verbatim — e.g.
// "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; ...)".
export const AI_BOT_USER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Perplexity-User",
  "ClaudeBot",
  "Claude-User",
  "Google-Extended",
  "Applebot-Extended",
  "Bytespider",
  "CCBot",
] as const;

export type AiBotName = (typeof AI_BOT_USER_AGENTS)[number];

export function matchAiBot(userAgent: string | null): AiBotName | null {
  if (!userAgent) return null;
  for (const bot of AI_BOT_USER_AGENTS) {
    if (userAgent.includes(bot)) return bot;
  }
  return null;
}
