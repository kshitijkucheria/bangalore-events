// Small inline SVG icon set (24x24, stroke). No icon font, no external requests.
import type { ReactNode } from "react";

const ICONS = {
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="M21 21l-4.6-4.6" />
    </>
  ),
  sliders: (
    <>
      <path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1" />
      <circle cx="15" cy="6" r="2" />
      <circle cx="9" cy="12" r="2" />
      <circle cx="17" cy="18" r="2" />
    </>
  ),
  heart: <path d="M12 20s-7.5-4.6-9.4-9.3A5.2 5.2 0 0 1 12 6.2a5.2 5.2 0 0 1 9.4 4.5C19.5 15.4 12 20 12 20z" />,
  calendar: (
    <>
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </>
  ),
  pin: (
    <>
      <path d="M12 21s-7-6-7-11.5a7 7 0 0 1 14 0C19 15 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </>
  ),
  share: <path d="M12 3v12M7 8l5-5 5 5M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />,
  external: <path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" />,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9M12 3C9.5 5.5 8.2 8.5 8.2 12s1.3 6.5 3.8 9" />
    </>
  ),
  directions: <path d="M3 11l18-8-8 18-2-8z" />,
  download: <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
  install: <path d="M12 3v11M7.5 9.5L12 14l4.5-4.5M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" />,
  sparkles: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </>
  ),
  // categories
  tech: (
    <>
      <rect x="6" y="6" width="12" height="12" rx="2" />
      <rect x="9.5" y="9.5" width="5" height="5" rx="1" />
      <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
    </>
  ),
  startup: (
    <>
      <path d="M9.5 14.5l-3-3C7.6 6.8 11.7 3 20 3c0 8.3-3.8 12.4-8.5 13.5z" />
      <path d="M6.5 11.5H3l2.5-3.5h4M12.5 17.5V21l3.5-2.5v-4M6 16c-1.5 1-2.5 3.5-2.5 4.5 1 0 3.5-1 4.5-2.5" />
      <circle cx="15" cy="9" r="1.6" />
    </>
  ),
  music: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="17" cy="16" r="3" />
    </>
  ),
  comedy: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M7.5 13.5s1.5 3 4.5 3 4.5-3 4.5-3M9 9.5v.5M15 9.5v.5" />
    </>
  ),
  arts: (
    <>
      <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-2 0-1.2-1-1.6-1-2.6 0-1 .9-1.4 1.9-1.4H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z" />
      <circle cx="7.5" cy="11.5" r="1.2" />
      <circle cx="10" cy="7" r="1.2" />
      <circle cx="15" cy="7" r="1.2" />
    </>
  ),
  workshop: <path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3zM21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z" />,
  food: <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10.5h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" />,
  sports: (
    <>
      <path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3.5 4M16 6h3a3 3 0 0 1-3.5 4M12 13v4M8 21h8M9.5 17h5v4h-5z" />
    </>
  ),
  games: (
    <>
      <rect x="3.5" y="3" width="11" height="16" rx="2" />
      <path d="M9 7.5l2.5 3.5L9 14.5 6.5 11zM17 6.5l2.6.7a2 2 0 0 1 1.4 2.4l-3 11.2a2 2 0 0 1-2.4 1.4L10 21" />
    </>
  ),
  wellness: <path d="M5 19C5 10 11 5 20 5c0 9-5 15-14 15-.6 0-1-.4-1-1zM5 19l8-8" />,
  community: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.6a5 5 0 0 1 5.5 5.4" />
    </>
  ),
  other: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  className = "size-5",
  filled = false,
  strokeWidth = 2,
}: {
  name: IconName;
  className?: string;
  filled?: boolean;
  strokeWidth?: number;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {ICONS[name]}
    </svg>
  );
}
