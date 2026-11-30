import { useState } from "react";
import type { EventItem } from "../types";
import { CATEGORY_META } from "../lib/category";
import { Icon } from "./Icon";

/** The event's image if it has one, otherwise a generated gradient tile for its category. */
export function Poster({ event: e, className = "", big = false }: { event: EventItem; className?: string; big?: boolean }) {
  const [imgOk, setImgOk] = useState(true);
  const meta = CATEGORY_META[e.category];

  if (e.image && imgOk) {
    return (
      <div className={`relative overflow-hidden bg-slate-200 dark:bg-slate-800 ${className}`}>
        <img
          src={e.image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setImgOk(false)}
          className="absolute inset-0 size-full object-cover"
        />
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-linear-to-br ${meta.gradient} text-white ${className}`}>
      {/* big faded glyph for texture */}
      <Icon
        name={e.category}
        strokeWidth={1.25}
        className={`absolute opacity-20 ${big ? "-right-8 -bottom-10 size-56" : "-right-4 -bottom-5 size-20"}`}
      />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgb(255_255_255/0.22),transparent_55%)]" />
      <div className={`relative flex size-full flex-col ${big ? "p-5" : "items-center justify-center"}`}>
        <Icon name={e.category} strokeWidth={big ? 1.75 : 2} className={big ? "size-10 drop-shadow" : "size-8 drop-shadow"} />
        {!big && (
          <span className="mt-1 text-[9px] font-bold tracking-wider uppercase opacity-90">{meta.label}</span>
        )}
      </div>
    </div>
  );
}
