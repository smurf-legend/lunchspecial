// Every special shows an image slot, even without an uploaded photo — a
// plain text listing reads as stale/abandoned next to ones with photos.
export default function SpecialImage({
  src,
  alt,
  className = "",
  iconClassName = "text-3xl",
  width,
  height,
}: {
  src?: string | null;
  alt: string;
  className?: string;
  iconClassName?: string;
  // Only for a fixed-size slot (e.g. the 80x80 card thumbnail) — passing
  // these lets the browser reserve that space before the image loads,
  // instead of shifting the layout once it arrives (Lighthouse's
  // cls-culprits-insight flagged exactly this). Left unset for a
  // responsive/aspect-ratio slot (e.g. SpecialGallery's aspect-video),
  // where a fixed pixel size would be wrong.
  width?: number;
  height?: number;
}) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt={alt} className={className} width={width} height={height} />
    );
  }

  return (
    <div
      role="img"
      aria-label={`No photo yet for ${alt}`}
      className={`flex items-center justify-center bg-gradient-to-br from-orange-50 to-amber-100 text-orange-300 ${className}`}
    >
      <span className={iconClassName}>🍽️</span>
    </div>
  );
}
