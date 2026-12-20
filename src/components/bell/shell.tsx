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
    return <BellSkeleton />;
  }

  const showSitting = focus && sitting;

  return (
    <div className="min-h-dvh text-ink">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col">
        <main className="flex-1 px-5 pt-8 pb-28">
          <header className="mb-6 flex items-center gap-3">
            <span className="glass grid size-12 place-items-center rounded-full text-bell">
              <Bell className="size-5 bell-swing" strokeWidth={1.75} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl leading-none">Chapter Bell</p>
              <p className="mt-1 text-sm text-muted">One hour for this year’s list</p>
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
