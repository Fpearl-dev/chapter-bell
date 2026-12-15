import { useEffect, useState } from "react";
import { BarChart3, Bell, BookOpen, Library } from "lucide-react";
import { cn } from "@/lib/cn";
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
  const [now, setNow] = useState(() => new Date());
  const terms = useBell((state) => state.terms);
  const seeded = useBell((state) => state.seeded);
  const sitting = useBell((state) => state.sitting);
  const beginYear = useBell((state) => state.beginYear);
  const startSitting = useBell((state) => state.startSitting);

  useAlarm();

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
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    const refresh = () => setNow(new Date());
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  if (!ready) {
    return (
      <div className="grid min-h-dvh place-items-center px-6 text-ink">
        <p className="glass rounded-card px-6 py-4 font-display text-4xl">Chapter Bell</p>
      </div>
    );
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
            <div>
              <p className="font-display text-2xl leading-none">Chapter Bell</p>
              <p className="mt-1 text-sm text-muted">One hour for this year’s list</p>
            </div>
          </header>
          {seeded && terms.length > 0 ? (
            <div className="glass mb-6 rounded-card px-4 py-4">
              <p className="text-pretty text-sm text-muted">
                Sample courses, so you can see a week already in motion. Your real list replaces them.
              </p>
              <Button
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
          <div className="mx-auto grid max-w-lg grid-cols-4">
            {TABS.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => {
                    setTab(item.id);
                    setFocus(false);
                  }}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 text-xs",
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

      {showSitting ? <SittingView onClose={() => setFocus(false)} /> : null}
    </div>
  );
}
