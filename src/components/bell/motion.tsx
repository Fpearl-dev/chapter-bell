import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useMagnetic<T extends HTMLElement>(active: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!active || !el) return;
    if (reducedMotion() || window.matchMedia("(pointer: coarse)").matches) return;
    const reach = 72;
    const onMove = (event: PointerEvent) => {
      const box = el.getBoundingClientRect();
      const dx = event.clientX - (box.left + box.width / 2);
      const dy = event.clientY - (box.top + box.height / 2);
      const dist = Math.hypot(dx, dy);
      if (dist > reach || dist === 0) {
        el.style.translate = "";
        return;
      }
      const pull = (1 - dist / reach) * 7;
      el.style.translate = `${(dx / dist) * pull}px ${(dy / dist) * pull}px`;
    };
    const clear = () => {
      el.style.translate = "";
    };
    window.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", clear);
    return () => {
      window.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", clear);
    };
  }, [active]);
  return ref;
}

export function ToggleSquash({
  on,
  label,
  onChange,
}: {
  on: boolean;
  label: string;
  onChange: (next: boolean) => void;
}) {
  const [squash, setSquash] = useState(0);
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={on}
      onClick={() => {
        setSquash((count) => count + 1);
        onChange(!on);
      }}
      className={cn(
        "relative h-8 w-14 shrink-0 rounded-full",
        on ? "glass-bell" : "bg-line",
      )}
    >
      <span
        className={cn(
          "absolute top-1 left-1 size-6 rounded-full bg-paper shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.2,0.9,0.2,1)]",
          on && "translate-x-6",
        )}
      >
        <span key={squash} className={cn("block size-full rounded-full", squash > 0 && "knob-squash")} />
      </span>
    </button>
  );
}

export function HoldConfirm({
  label,
  onConfirm,
}: {
  label: string;
  onConfirm: () => void;
}) {
  const [progress, setProgress] = useState(0);
  const frame = useRef(0);
  const started = useRef(0);
  const done = useRef(false);

  function stop(commit: boolean) {
    cancelAnimationFrame(frame.current);
    if (commit && done.current) onConfirm();
    done.current = false;
    setProgress(0);
  }

  function start() {
    done.current = false;
    started.current = performance.now();
    const tick = (now: number) => {
      const next = Math.min(1, (now - started.current) / 680);
      setProgress(next);
      if (next >= 1) {
        done.current = true;
        stop(true);
        return;
      }
      frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }

  return (
    <button
      type="button"
      className="relative min-h-11 w-full overflow-hidden rounded-full px-3 text-left text-sm text-ink"
      onPointerDown={start}
      onPointerUp={() => stop(false)}
      onPointerLeave={() => stop(false)}
      onPointerCancel={() => stop(false)}
      onKeyDown={(event) => {
        if (event.key === " " || event.key === "Enter") {
          event.preventDefault();
          if (progress === 0) start();
        }
      }}
      onKeyUp={(event) => {
        if (event.key === " " || event.key === "Enter") stop(false);
      }}
    >
      <span className="absolute inset-y-0 left-0 bg-bell/35" style={{ width: `${progress * 100}%` }} />
      <span className="relative">{progress > 0.05 ? "Keep holding" : label}</span>
    </button>
  );
}

export function OriginMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [place, setPlace] = useState({ top: 0, left: 0, origin: "top left" });

  function toggle() {
    const box = buttonRef.current?.getBoundingClientRect();
    if (!box) return;
    const openUp = window.innerHeight - box.bottom < 210;
    const alignEnd = box.left + 200 > window.innerWidth - 12;
    setPlace({
      top: openUp ? box.top - 8 : box.bottom + 8,
      left: alignEnd ? box.right : box.left,
      origin: `${openUp ? "bottom" : "top"} ${alignEnd ? "right" : "left"}`,
    });
    setOpen((value) => !value);
  }

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-haspopup="menu"
        className="glass glass-rim min-h-11 rounded-full px-3 text-sm text-ink"
        onClick={toggle}
      >
        {label}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className="fixed inset-0 z-50" onClick={() => setOpen(false)}>
              <div
                role="menu"
                className="origin-menu glass-sheet absolute z-10 min-w-48 rounded-2xl p-1.5"
                style={{
                  top: place.top,
                  left: place.left,
                  transformOrigin: place.origin,
                  translate: place.origin.includes("bottom")
                    ? place.origin.includes("right")
                      ? "-100% -100%"
                      : "0 -100%"
                    : place.origin.includes("right")
                      ? "-100% 0"
                      : "0 0",
                }}
                onClick={(event) => {
                  event.stopPropagation();
                  if ((event.target as HTMLElement).closest("[role='menuitem']")) setOpen(false);
                }}
              >
                {children}
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

export function SearchExpand({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      className={cn(
        "glass glass-rim flex h-11 items-center overflow-hidden rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]",
        open ? "w-full" : "w-11",
      )}
    >
      <button
        type="button"
        aria-label={open ? "Close search" : "Search courses"}
        className="grid size-11 shrink-0 place-items-center text-ink"
        onClick={() => {
          if (open) {
            onChange("");
            setOpen(false);
            return;
          }
          setOpen(true);
          requestAnimationFrame(() => inputRef.current?.focus());
        }}
      >
        <Search className="size-4" strokeWidth={1.75} />
      </button>
      <input
        ref={inputRef}
        value={value}
        placeholder="Code, course, or topic"
        aria-label="Search courses"
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent pr-3 text-base text-ink outline-none placeholder:text-muted",
          !open && "w-0 opacity-0",
        )}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

export function LiquidHeart({
  on,
  label,
  onToggle,
}: {
  on: boolean;
  label: string;
  onToggle: () => void;
}) {
  const [pop, setPop] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={label}
      onClick={() => {
        setPop((count) => count + 1);
        onToggle();
      }}
      className={cn("heart-btn relative grid size-11 place-items-center", on && "is-on")}
    >
      <svg viewBox="0 0 24 24" className="size-6 overflow-visible" aria-hidden="true">
        <path
          key={pop}
          className={cn("heart-shape", pop > 0 && on && "heart-pop")}
          d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z"
        />
      </svg>
      {on ? <span key={`blob-${pop}`} className="heart-blob" /> : null}
    </button>
  );
}
