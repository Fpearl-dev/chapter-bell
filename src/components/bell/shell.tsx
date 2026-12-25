import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { BarChart3, Bell, BookOpen, Library } from "lucide-react";
import { cn } from "@/lib/cn";
import { applyTheme, readTheme, systemTheme, THEME_KEY, writeTheme, type ThemeChoice } from "@/lib/bell/theme";
import { termNameFor } from "@/lib/bell/dates";
import { useBell } from "@/lib/bell/store";
import { BellView } from "./bell-view";
import { ProgressView } from "./progress-view";
import { SittingView } from "./sitting-view";
import { SyllabusView } from "./syllabus-view";
import { TodayView } from "./today-view";
import { Button } from "./ui";
import { useAlarm } from "./use-alarm";

type Tab = "today" | "list" | "progress" | "bell";

function SantaBell({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 160 160" aria-hidden="true">
      <defs>
        <radialGradient id="cb-brass" cx="36%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#fff4cc" />
          <stop offset="22%" stopColor="#f0c86a" />
          <stop offset="58%" stopColor="#c48a28" />
          <stop offset="100%" stopColor="#6a4212" />
        </radialGradient>
        <linearGradient id="cb-hat" x1="20%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#ff5a68" />
          <stop offset="42%" stopColor="#d0122b" />
          <stop offset="100%" stopColor="#8a0e1c" />
        </linearGradient>
        <radialGradient id="cb-pom" cx="32%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#f3efe8" />
          <stop offset="100%" stopColor="#cfc6b8" />
        </radialGradient>
        <filter id="cb-drop" x="-20%" y="-20%" width="140%" height="150%">
          <feDropShadow dx="0" dy="6" stdDeviation="3" floodColor="#1c241c" floodOpacity="0.28" />
        </filter>
      </defs>
      <g filter="url(#cb-drop)">
        <path
          fill="url(#cb-brass)"
          d="M80 70c14 0 22 10 24 22 16 4 28 20 24 42-2 14-16 18-48 18s-46-4-48-18c-4-22 8-38 24-42 2-12 10-22 24-22z"
        />
        <path fill="#fff" opacity="0.42" d="M62 84c-8 8-10 22-6 36 8-2 14-10 16-22 1-8-2-14-10-14z" />
        <ellipse cx="80" cy="140" rx="36" ry="11" fill="#8a5a16" />
        <ellipse cx="80" cy="138" rx="28" ry="8" fill="#3a2610" />
        <circle cx="80" cy="128" r="6" fill="#e7c36a" />
        <circle cx="78" cy="126" r="2" fill="#fff6d8" />
        <path
          fill="url(#cb-hat)"
          d="M58 78C50 54 42 30 60 18c16-10 36-4 46 14 12 20 26 36 36 54 4 8 0 18-10 18-8 0-12-8-18-20-8-16-18-26-28-20-8 4-16 10-28 14z"
        />
        <path fill="#fff" opacity="0.28" d="M64 28c10-8 24-6 32 8 4 8-6 6-14 2-10-6-14-8-18-10z" />
        <ellipse cx="74" cy="78" rx="30" ry="12" fill="#fff" />
        <circle cx="50" cy="78" r="7" fill="url(#cb-pom)" />
        <circle cx="64" cy="84" r="7.5" fill="url(#cb-pom)" />
        <circle cx="80" cy="86" r="8" fill="url(#cb-pom)" />
        <circle cx="96" cy="82" r="7.5" fill="url(#cb-pom)" />
        <circle cx="128" cy="100" r="14" fill="url(#cb-pom)" />
        <circle cx="123" cy="95" r="4" fill="#fff" />
      </g>
    </svg>
  );
}

const FLAKES = [
  { left: "6%", size: 10, duration: 13, delay: -2, drift: "a" },
  { left: "14%", size: 6, duration: 9, delay: -6, drift: "b" },
  { left: "22%", size: 14, duration: 16, delay: -1, drift: "a" },
  { left: "31%", size: 7, duration: 11, delay: -8, drift: "b" },
  { left: "39%", size: 11, duration: 14, delay: -4, drift: "a" },
  { left: "47%", size: 5, duration: 8, delay: -3, drift: "b" },
  { left: "55%", size: 13, duration: 15, delay: -9, drift: "a" },
  { left: "63%", size: 8, duration: 10, delay: -5, drift: "b" },
  { left: "71%", size: 6, duration: 12, delay: -7, drift: "a" },
  { left: "78%", size: 15, duration: 17, delay: -2, drift: "b" },
  { left: "86%", size: 7, duration: 9, delay: -11, drift: "a" },
  { left: "93%", size: 11, duration: 13, delay: -6, drift: "b" },
  { left: "3%", size: 8, duration: 18, delay: -13, drift: "b" },
  { left: "18%", size: 5, duration: 10, delay: -14, drift: "a" },
  { left: "28%", size: 12, duration: 12, delay: -10, drift: "b" },
  { left: "44%", size: 9, duration: 15, delay: -12, drift: "a" },
  { left: "58%", size: 6, duration: 8, delay: -15, drift: "b" },
  { left: "67%", size: 14, duration: 16, delay: -3, drift: "a" },
  { left: "82%", size: 8, duration: 11, delay: -16, drift: "b" },
  { left: "97%", size: 5, duration: 9, delay: -4, drift: "a" },
];

function Snow() {
  return (
    <div className="snow" aria-hidden="true">
      {FLAKES.map((flake, index) => (
        <span
          key={index}
          className={flake.drift === "a" ? "snow-a" : "snow-b"}
          style={{
            left: flake.left,
            fontSize: flake.size,
            animationDuration: `${flake.duration}s`,
            animationDelay: `${flake.delay}s`,
          }}
        >
          ❄
        </span>
      ))}
    </div>
  );
}

const TABS: { id: Tab; label: string; icon: typeof Bell }[] = [
  { id: "today", label: "Today", icon: BookOpen },
  { id: "list", label: "Courses", icon: Library },
  { id: "progress", label: "Streak", icon: BarChart3 },
  { id: "bell", label: "Bell", icon: Bell },
];

export function ChapterBellApp() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState<Tab>("today");
  const [focus, setFocus] = useState(false);
  const [theme, setTheme] = useState<ThemeChoice>("light");
  const [showSkeleton, setShowSkeleton] = useState(true);
  const navRef = useRef<HTMLDivElement>(null);
  const [pill, setPill] = useState({ left: 0, width: 0 });
  const [pillMoving, setPillMoving] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const terms = useBell((state) => state.terms);
  const seeded = useBell((state) => state.seeded);
  const sitting = useBell((state) => state.sitting);
  const beginYear = useBell((state) => state.beginYear);
  const startSitting = useBell((state) => state.startSitting);

  useAlarm();

  useLayoutEffect(() => {
    const next = readTheme();
    setTheme(next);
    applyTheme(next);
  }, []);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const onChange = () => {
      if (localStorage.getItem(THEME_KEY)) return;
      const next = systemTheme();
      setTheme(next);
      applyTheme(next);
    };
    media.addEventListener("change", onChange);
    return () => media.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    let live = true;
    void Promise.resolve(useBell.persist.rehydrate()).finally(() => {
      if (!live) return;
      if (useBell.getState().terms.length === 0) {
        useBell.getState().loadSample(new Date());
      }
      setReady(true);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const id = window.setTimeout(() => setShowSkeleton(false), 320);
    return () => window.clearTimeout(id);
  }, [ready]);

  useLayoutEffect(() => {
    if (!ready) return;
    const row = navRef.current;
    const active = row?.querySelector<HTMLElement>(`[data-tab="${tab}"]`);
    if (!active) return;
    setPill({ left: active.offsetLeft, width: active.offsetWidth });
    setPillMoving(true);
    const id = window.setTimeout(() => setPillMoving(false), 420);
    return () => window.clearTimeout(id);
  }, [tab, ready]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    const refresh = () => setNow(new Date());
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (!ready && showSkeleton) {
    return (
      <>
        <Snow />
        <BellSkeleton />
      </>
    );
  }

  const showSitting = focus && sitting;

  return (
    <>
      <Snow />
      <div className="relative z-[1] min-h-dvh text-ink">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
        <main className="flex-1 px-5 pt-8 pb-28">
          <header className="mb-6 flex items-center gap-3">
            <span className="grid size-16 shrink-0 place-items-center">
              <SantaBell className="size-16 bell-swing" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl leading-none">Chapter Bell</p>
              <p className="mt-1 text-sm text-muted">One hour for this year’s list</p>
              <p className="text-xs text-bell">Christmas and the new year</p>
            </div>
            <button
              type="button"
              className="glass glass-rim min-h-11 shrink-0 rounded-full px-3 text-sm text-ink"
              aria-pressed={theme === "dark"}
              onClick={() => {
                const next = theme === "dark" ? "light" : "dark";
                writeTheme(next);
                setTheme(next);
              }}
            >
              {theme === "dark" ? "Day" : "Night"}
            </button>
          </header>
          {seeded && terms.length > 0 ? (
            <div className="glass mb-6 rounded-card px-4 py-4">
              <p className="text-pretty text-sm text-muted">
                Sample courses, so you can see a week already in motion. Your real list replaces them.
              </p>
              <Button
                magnetic
                className="mt-3"
                onClick={() => {
                  beginYear(termNameFor(new Date()), true);
                  setTab("list");
                  setFocus(false);
                }}
              >
                Start my year
              </Button>
            </div>
          ) : null}

          {tab === "today" ? (
            <TodayView
              now={now}
              onStart={(readingId, minutes) => {
                startSitting(readingId, minutes);
                setFocus(true);
              }}
              onResume={() => setFocus(true)}
            />
          ) : null}
          {tab === "list" ? <SyllabusView /> : null}
          {tab === "progress" ? <ProgressView now={now} /> : null}
          {tab === "bell" ? <BellView /> : null}
        </main>

        <nav className="glass-nav nav-safe fixed inset-x-0 bottom-0 z-30" aria-label="Sections">
          <div ref={navRef} className="relative mx-auto grid max-w-lg grid-cols-4">
            <span
              aria-hidden
              className={cn(
                "pill-glide pointer-events-none absolute top-2 bottom-2 rounded-full bg-bell/15",
                pillMoving && "is-moving",
              )}
              style={{ left: pill.left, width: pill.width }}
            />
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-tab={item.id}
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setTab(item.id);
                    setFocus(false);
                  }}
                  className={cn(
                    "relative z-10 flex min-h-16 flex-col items-center justify-center gap-1 text-xs",
                    active ? "text-bell" : "text-muted",
                  )}
                >
                  <Icon className="size-5" strokeWidth={1.75} />
                  {item.label}
                </button>
              );
            })}
          </div>
        </nav>
      </div>

      {showSkeleton ? (
        <div className={cn("pointer-events-none fixed inset-0 z-40 transition-opacity duration-300", ready && "opacity-0")}>
          <BellSkeleton />
        </div>
      ) : null}

      {showSitting ? <SittingView onClose={() => setFocus(false)} /> : null}
    </div>
    </>
  );
}

function BellSkeleton() {
  return (
    <div className="min-h-dvh px-5 pt-8 text-ink">
      <div className="mx-auto max-w-lg">
        <div className="mb-6 flex items-center gap-3">
          <div className="skel size-12 rounded-full" />
          <div className="flex-1 space-y-2">
            <div className="skel h-6 w-40 rounded-lg" />
            <div className="skel h-3 w-52 rounded-lg" />
          </div>
        </div>
        <div className="skel h-28 rounded-card" />
        <div className="mt-8 skel h-10 w-48 rounded-lg" />
        <div className="mt-4 skel h-40 rounded-card" />
        <div className="mt-3 skel h-24 rounded-card" />
      </div>
    </div>
  );
}
