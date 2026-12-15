import { lazy, Suspense } from "react";
import {
  computeStreaks,
  courseStats,
  minutesThisTerm,
  orderedQueue,
  recentDays,
  syllabusRemaining,
  termReadingIds,
} from "@/lib/bell/logic";
import { useBell } from "@/lib/bell/store";
import { Meter } from "./ui";

const MinutesChart = lazy(() => import("./minutes-chart"));

export function ProgressView({ now }: { now: Date }) {
  const courses = useBell((state) => state.courses);
  const readings = useBell((state) => state.readings);
  const entries = useBell((state) => state.entries);
  const schedule = useBell((state) => state.schedule);
  const termId = useBell((state) => state.activeTermId);
  const terms = useBell((state) => state.terms);
  const term = terms.find((item) => item.id === termId);
  const ids = termReadingIds(courses, readings, termId);
  const rows = orderedQueue(courses, readings, termId);
  const remaining = syllabusRemaining(rows, entries);
  const streaks = computeStreaks(now, schedule, entries, ids, remaining);
  const stats = courseStats(courses, readings, entries, termId);
  const minutes = minutesThisTerm(entries, ids);
  const papers = stats.reduce((sum, item) => sum + item.count, 0);
  const done = stats.reduce((sum, item) => sum + item.done, 0);
  const points = recentDays(now, 14, entries, ids);

  return (
    <div className="rise">
      <p className="text-sm text-muted">{term?.name ?? "This year"}</p>
      <h1 className="mt-2 font-display text-4xl leading-none">The streak</h1>
      <p className="mt-6 font-display text-7xl leading-none tabular-nums">{streaks.current}</p>
      <p className="mt-2 text-sm text-muted">
        {streaks.current === 1 ? "scheduled day kept" : "scheduled days kept"}
        {" · "}
        longest {streaks.longest}
      </p>
      <p className="mt-3 text-pretty text-sm text-muted">
        A day counts when you sit the full hour, or when you finish the last paper early. Days you didn’t schedule never break it.
        {streaks.todayScheduled
          ? streaks.todayKept
            ? " Today is already kept."
            : " Today is still open."
          : " Today isn’t on the bell."}
      </p>

      <dl className="mt-6 grid grid-cols-2 gap-3">
        <div className="glass rounded-card px-4 py-3">
          <dt className="text-sm text-muted">Minutes sat</dt>
          <dd className="mt-1 font-display text-3xl tabular-nums">{minutes}</dd>
        </div>
        <div className="glass rounded-card px-4 py-3">
          <dt className="text-sm text-muted">Papers finished</dt>
          <dd className="mt-1 font-display text-3xl tabular-nums">
            {done}
            <span className="text-lg text-muted">/{papers}</span>
          </dd>
        </div>
      </dl>

      <h2 className="mt-8 font-display text-2xl">Last 14 days</h2>
      <div className="mt-3">
        <Suspense fallback={<div className="glass h-40 rounded-card" />}>
          <MinutesChart points={points} />
        </Suspense>
      </div>

      <h2 className="mt-6 font-display text-2xl">By course</h2>
      {stats.length === 0 ? (
        <p className="mt-3 text-sm text-muted">Add courses and the term will take shape here.</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {stats.map((item) => (
            <li key={item.course.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 truncate text-sm">
                  <span className="tracking-widest text-binding uppercase">{item.course.code}</span>
                  <span className="text-muted"> · {item.course.title}</span>
                </p>
                <p className="shrink-0 text-sm tabular-nums text-muted">
                  {item.done}/{item.count}
                </p>
              </div>
              <div className="mt-2">
                <Meter value={item.logged} max={item.total} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-muted">{remaining} minutes still unread on this year.</p>
    </div>
  );
}
