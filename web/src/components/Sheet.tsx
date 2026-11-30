// Bottom sheet. Closes on backdrop tap, Escape, and the Android back button/gesture.
import { useEffect, useRef, useState, type ReactNode } from "react";

interface Props {
  open: boolean;
  onClose: () => void;
  label: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function Sheet({ open, onClose, label, children, footer }: Props) {
  const [rendered, setRendered] = useState(open);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // keep it mounted briefly after closing so the exit animation can play
  useEffect(() => {
    if (open) {
      setRendered(true);
      return;
    }
    const t = setTimeout(() => setRendered(false), 200);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let poppedByBack = false;
    history.pushState({ sheet: label }, "");
    const onPop = () => {
      poppedByBack = true;
      onCloseRef.current();
    };
    const onKey = (ev: KeyboardEvent) => ev.key === "Escape" && onCloseRef.current();
    window.addEventListener("popstate", onPop);
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      if (!poppedByBack) history.back(); // drop the entry we pushed
    };
  }, [open, label]);

  if (!rendered) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={label}>
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-slate-950/50 backdrop-blur-[2px] ${open ? "animate-fade-in" : "animate-fade-out"}`}
      />
      <div
        className={`absolute inset-x-0 bottom-0 mx-auto flex max-h-[92dvh] max-w-2xl flex-col overflow-hidden rounded-t-[28px] bg-white shadow-2xl dark:bg-slate-900 ${
          open ? "animate-sheet-in" : "animate-sheet-out"
        }`}
      >
        <div className="flex justify-center pt-2.5 pb-1">
          <span className="h-1.5 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
        </div>
        <div className="flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && (
          <div className="border-t border-slate-200 bg-white/95 px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-white/10 dark:bg-slate-900/95">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
