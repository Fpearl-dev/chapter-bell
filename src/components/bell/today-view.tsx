import { useState } from "react";
import { Check, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";
import { addDays, dayKey, formatBell, formatClock, formatLead, formatLong } from "@/lib/bell/dates";
import { MISSED_AFTER_MS } from "@/lib/bell/notify";
import {
  bellPhase,
  earnedOn,
  entriesToday,
  orderedQueue,
  planToday,
  slotOn,
  syllabusRemaining,
  termReadingIds,
  thisWeek,
  type Slice,
} from "@/lib/bell/logic";
import { useBell } from "@/lib/bell/store";
import { useSittingElapsed } from "./use-elapsed";
import { Button } from "./ui";

function whenLabel(now: Date, next: Date): string {
  const time = formatBell(next.getHours(), next.getMinutes());
  if (dayKey(next) === dayKey(now)) return `Today at ${time}`;
  if (dayKey(next) === dayKey(addDays(now, 1))) return `Tomorrow at ${time}`;
  const weekday = next.toLocaleDateString("en-GB", { weekday: "long" });
  return `${weekday} at ${time}`;
}

export function TodayView({
  now,
  onStart,
  onResume,
}: {
  now: Date;
  onStart: (readingId: string, minutes: number) => void;
  onResume: () => void;
}) {
  const courses = useBell((state) => state.courses);
  const readings = useBell((state) => state.readings);
  const entries = useBell((state) => state.entries);
  const schedule = useBell((state) => state.schedule);
  const termId = useBell((state) => state.activeTermId);
  const terms = useBell((state) => state.terms);
  const logMinutes = useBell((state) => state.logMinutes);
  const undoEntry = useBell((state) => state.undoEntry);
  const sitting = useBell((state) => state.sitting);
  const pauseSitting = useBell((state) => state.pauseSitting);
  const resumeSitting = useBell((state) => state.resumeSitting);
  const clearSitting = useBell((state) => state.clearSitting);
  const elapsed = useSittingElapsed();
  const [readAhead, setReadAhead] = useState(false);
  const [further, setFurther] = useState(false);

  const term = terms.find((item) => item.id === termId);
  const ids = termReadingIds(courses, readings, termId);
  const rows = orderedQueue(courses, readings, termId);
  const remaining = syllabusRemaining(rows, entries);
  const earned = earnedOn(entries, dayKey(now), ids);
  const slices = planToday({ now, schedule, courses, readings, entries, termId, freshBlock: further });
  const logged = entriesToday(now, entries, courses, readings, termId);
  const week = thisWeek(now, schedule, entries, ids, remaining);
  const slot = slotOn(schedule, now);
  const todayScheduled = slot.on;
  const todayKept =
    todayScheduled && (earned >= slot.durationMin || (earned > 0 && remaining === 0));
  const phase = bellPhase(now, schedule, todayKept, todayScheduled);
  const courseCount = courses.filter((course) => course.termId === termId).length;
  const interactive = further || ((todayScheduled || readAhead) && !todayKept);
  const leftInSitting = further
    ? slices.reduce((sum, slice) => sum + slice.minutes, 0)
    : Math.max(0, slot.durationMin - earned);
  const missed =
    phase.kind === "due" && now.getTime() - phase.at.getTime() >= MISSED_AFTER_MS;

  return (
    <div className="rise">
      <p className="text-sm text-muted">{formatLong(now)}</p>
      <div className="mt-2 flex items-end justify-between gap-3">
        <h1 className="font-display text-4xl leading-none">
          {todayKept ? "Hour kept" : todayScheduled ? "Today's hour" : "Day off"}
        </h1>
      </div>
      <p className="mt-3 text-sm text-muted">
        {term?.name ?? "This year"}
        {" · "}
        {phase.kind === "kept" && `Bell was ${formatBell(slot.hour, slot.minute)}`}
        {phase.kind === "upcoming" &&
          `Rings at ${formatBell(slot.hour, slot.minute)} · ${formatLead(phase.at.getTime() - now.getTime())}`}
        {phase.kind === "due" &&
          (missed
            ? `You missed ${formatBell(slot.hour, slot.minute)}. The bell keeps ringing until this course is sat.`
            : `The bell rang at ${formatBell(slot.hour, slot.minute)}. The sitting is open.`)}
        {phase.kind === "off" && `Next bell ${whenLabel(now, phase.next)}`}
        {phase.kind === "unscheduled" && "Turn on a day that you actually have free."}
      </p>

      <ol className="mt-6 grid grid-cols-7 gap-1" aria-label="This week">
        {week.map((cell) => (
          <li key={cell.key} className="text-center">
            <span className="block text-xs text-muted">{cell.label}</span>
            <span
              className={cn(
                "mx-auto mt-1 grid size-8 place-items-center rounded-full",
                cell.kept && "bg-binding text-on-binding",
                !cell.kept && cell.isToday && cell.scheduled && "border border-bell",
                !cell.kept && !cell.isToday && cell.scheduled && !cell.isFuture && "bg-line",
                !cell.kept && cell.isFuture && cell.scheduled && "border border-line",
              )}
              aria-label={
                cell.kept
                  ? "Kept"
                  : !cell.scheduled
                    ? "Off"
                    : cell.isFuture
                      ? "Ahead"
                      : cell.isToday
                        ? "Open"
                        : "Missed"
              }
            >
              {cell.kept ? <Check className="size-3.5" /> : null}
            </span>
          </li>
        ))}
      </ol>

      {sitting ? (
        <div className="glass mt-6 flex items-center justify-between gap-3 rounded-card px-4 py-3">
          <div className="min-w-0">
            <p className="text-sm text-muted">Timer running</p>
            <p className="truncate font-display text-xl tabular-nums">{formatClock(Math.max(0, sitting.planned * 60000 - elapsed))}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              tone="line"
              className="size-11 px-0"
              aria-label={sitting.runningSince ? "Pause" : "Resume"}
              onClick={() => (sitting.runningSince ? pauseSitting() : resumeSitting())}
            >
              {sitting.runningSince ? <Pause className="size-4" /> : <Play className="size-4" />}
            </Button>
            <Button tone="ghost" onClick={clearSitting}>
              Stop
            </Button>
            <Button tone="bell" onClick={onResume}>
              Return
            </Button>
          </div>
        </div>
      ) : null}

      {courseCount === 0 ? (
        <Empty
          title="No courses this year"
          body="Add the courses you’re sitting this year. Next year, start a fresh list — the old one stays as a record."
        />
      ) : rows.length === 0 ? (
        <Empty
          title="No papers yet"
          body="Add chapters, articles, and problem sets. Chapter Bell splits them across the free minutes you set."
        />
      ) : remaining === 0 && earned === 0 ? (
        <Empty
          title="The list is clear"
          body="Every paper on this year is finished. When the term turns, start a new year and paste the next syllabus."
        />
      ) : (
        <div className="mt-6">
          {todayKept ? (
            <p className="text-pretty text-ink">
              {earned} minutes sat.{" "}
              {remaining === 0 ? "Nothing is left on this year’s list." : "The streak holds."}
            </p>
          ) : null}

          {!todayScheduled && !readAhead && slices.length > 0 ? (
            <div className="mt-4">
              <p className="text-pretty text-sm text-muted">
                {schedule.slots.every((item) => item.on)
                  ? "Today isn’t on the bell."
                  : "Today isn’t a bell day, so the streak won’t ask anything of you."}{" "}
                The next sitting is {leftInSitting} minutes.
              </p>
              <ul className="mt-4 space-y-3">
                {slices.map((slice) => (
                  <SliceCard key={slice.readingId} slice={slice} />
                ))}
              </ul>
              <Button className="mt-4 w-full" tone="line" onClick={() => setReadAhead(true)}>
                Read ahead anyway
              </Button>
            </div>
          ) : null}

          {interactive && slices.length > 0 ? (
            <div className="mt-4">
              <p className="text-sm text-muted">
                {leftInSitting} {leftInSitting === 1 ? "minute" : "minutes"} across {slices.length}{" "}
                {slices.length === 1 ? "paper" : "papers"}
              </p>
              <ul className="mt-3 space-y-3">
                {slices.map((slice, index) => (
                  <li key={slice.readingId}>
                    <SliceCard slice={slice} />
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button className="flex-1" onClick={() => logMinutes(slice.readingId, slice.minutes)}>
                        Mark read
                      </Button>
                      {index === 0 && !sitting ? (
                        <Button tone="line" className="flex-1" onClick={() => onStart(slice.readingId, slice.minutes)}>
                          Start timer
                        </Button>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {!todayScheduled && earned >= slot.durationMin && remaining > 0 ? (
            <p className="mt-4 text-sm text-binding">That’s a full sitting, even on a free day.</p>
          ) : null}

          {logged.length > 0 ? (
            <div className="mt-6">
              <h2 className="font-display text-xl">Sat with today</h2>
              <ul className="mt-2 divide-y divide-line">
                {logged.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="text-xs tracking-widest text-binding uppercase">{item.code}</p>
                      <p className="truncate text-sm">{item.title}</p>
                    </div>
                    <button
                      type="button"
                      className="min-h-11 shrink-0 text-sm text-muted"
                      onClick={() => undoEntry(item.id)}
                    >
                      Undo {item.minutes} min
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {todayKept && !further ? (
            <p className="mt-4 text-sm text-muted">
              {remaining === 0 ? "This year’s list is finished." : "The hour is kept. Sit further if you want the next papers."}
            </p>
          ) : null}
          {todayKept && !further && remaining > 0 ? (
            <Button tone="line" className="mt-3 w-full" onClick={() => setFurther(true)}>
              Sit further
            </Button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function SliceCard({ slice }: { slice: Slice }) {
  const partial = slice.minutes < slice.remaining;
  return (
    <article className="glass rounded-card px-4 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs tracking-widest text-binding uppercase">{slice.code}</p>
        <p className="text-sm tabular-nums text-muted">{slice.minutes} min</p>
      </div>
      <h2 className="mt-2 font-display text-2xl leading-tight">{slice.title}</h2>
      {slice.cite ? <p className="mt-1 text-sm text-muted">{slice.cite}</p> : null}
      {partial ? (
        <p className="mt-2 text-sm text-muted">{slice.remaining - slice.minutes} min of this paper stays for later.</p>
      ) : null}
    </article>
  );
}

function Empty({ title, body }: { title: string; body: string }) {
  return (
    <div className="glass mt-8 rounded-card px-4 py-5">
      <h2 className="font-display text-2xl">{title}</h2>
      <p className="mt-2 text-pretty text-sm text-muted">{body}</p>
    </div>
  );
}
