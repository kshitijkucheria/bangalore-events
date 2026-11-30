// Saved (hearted) events, kept on this device only.
import { useCallback, useState } from "react";

const KEY = "blr-events:saved:v1";

function load(): Set<string> {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return new Set(Array.isArray(raw) ? raw.filter((x) => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

export function useSaved(): [Set<string>, (id: string) => void] {
  const [saved, setSaved] = useState<Set<string>>(load);
  const toggle = useCallback((id: string) => {
    setSaved((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(KEY, JSON.stringify([...next]));
      } catch {
        // storage unavailable: saved list lasts for this visit only
      }
      return next;
    });
  }, []);
  return [saved, toggle];
}
