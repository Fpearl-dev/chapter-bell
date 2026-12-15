import type { ButtonHTMLAttributes, ReactNode } from "react";
import { useEffect } from "react";
import { cn } from "@/lib/cn";

export function Button({
  tone = "bell",
  className,
  type = "button",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: "bell" | "ghost" | "line" | "binding" }) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-base font-medium",
        "transition-transform duration-150 ease-out active:not-disabled:scale-[0.96] disabled:opacity-40",
        tone === "bell" && "glass-bell",
        tone === "binding" && "glass-binding",
        tone === "line" && "glass text-ink",
        tone === "ghost" && "bg-transparent text-ink",
        className,
      )}
      {...props}
    />
  );
}

export const fieldClass =
  "glass min-h-11 w-full rounded-xl px-3 text-base text-ink outline-none";

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-muted">{label}</span>
      {children}
    </label>
  );
}

export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" className="absolute inset-0 bg-ink/40" aria-label="Close" onClick={onClose} />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="glass relative z-10 max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-3xl px-5 pt-5 pb-8 sm:rounded-card"
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl leading-tight">{title}</h2>
          <Button tone="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Meter({ value, max }: { value: number; max: number }) {
  const pct = max <= 0 ? 0 : Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-line" role="meter" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
      <div className="h-full rounded-full bg-binding transition-[width] duration-200 ease-out" style={{ width: `${pct}%` }} />
    </div>
  );
}
