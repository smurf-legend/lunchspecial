// Renders nothing until NEXT_PUBLIC_BEEHIIV_EMBED_URL is set — Clark hasn't
// signed up for Beehiiv yet, so this stays invisible (not a broken empty
// box) until he supplies the embed URL from Beehiiv's own "embed" publish
// flow (Settings > Subscribe Forms > Embed) and sets the env var in Vercel.
// No code change needed at that point, just the env var + a redeploy.
export default function NewsletterSignup({ className = "" }: { className?: string }) {
  const embedUrl = process.env.NEXT_PUBLIC_BEEHIIV_EMBED_URL;
  if (!embedUrl) return null;

  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-4 ${className}`}>
      <p className="font-semibold text-sm mb-1">Get the best lunch deals in your inbox</p>
      <p className="text-sm text-gray-500 mb-3">
        A weekly email with the best new lunch specials in Sydney. No spam, unsubscribe anytime.
      </p>
      <iframe
        src={embedUrl}
        title="Subscribe to the LunchSpecial newsletter"
        className="w-full border-0"
        height={320}
        loading="lazy"
      />
    </div>
  );
}
