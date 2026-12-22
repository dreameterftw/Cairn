import { Link } from "react-router-dom";

/** Three stacked stones and the name. */
export function Wordmark() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5 text-lg font-bold no-underline" aria-label="Cairn">
      <svg viewBox="0 0 40 40" className="size-8" aria-hidden>
        <path d="M3 32c-.5-4 4-6 17-6s17.5 2 17 6c-.5 3.5-5 4.5-17 4.5S3.5 35.5 3 32Z" fill="currentColor" opacity=".55" />
        <path d="M8 20.5c0-3.5 4-5.5 12.5-5.5S33 17 32.5 20.5c-.5 3-4 4-12.5 4s-12-1-12-4Z" fill="currentColor" opacity=".85" />
        <path d="M13 10c0-3.3 2.800-5.5 7.5-5.5S28 6.700 27.5 10c-.4 2.800-3 3.700-7.5 3.700S13.3 12.800 13 10Z" fill="var(--amber)" />
      </svg>
      Cairn
    </Link>
  );
}
