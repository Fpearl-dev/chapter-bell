import { addDays, dayKey, formatShortWeekday, mondayOf, parseKey, startOfDay } from "./dates";
import type { Course, DaySlot, Entry, Reading, Schedule } from "./types";

export type Slice = {
  readingId: string;
  courseId: string;
  code: string;
  courseTitle: string;
  title: string;
  cite: string;
  /** Minutes assigned to this sitting. */
  minutes: number;
  /** Minutes still unread on the paper before this chunk. */
  remaining: number;
};

export type QueueRow = { course: Course; reading: Reading };

export function slotOn(schedule: Schedule, date: Date): DaySlot {
  return schedule.slots[date.getDay()] ?? { on: false, hour: 19, minute: 30, durationMin: 45 };
}

export function anyDayOn(schedule: Schedule): boolean {
  return schedule.slots.some((slot) => slot.on);
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function loggedMinutes(readingId: string, entries: Entry[]): number {
  let sum = 0;
  for (const entry of entries) {
    if (entry.readingId === readingId) sum += entry.minutes;
  }
  return sum;
}

export function remainingMinutes(reading: Reading, entries: Entry[]): number {
  return Math.max(0, reading.minutes - loggedMinutes(reading.id, entries));
}

export function orderedQueue(courses: Course[], readings: Reading[], termId: string): QueueRow[] {
  const list = courses
    .filter((course) => course.termId === termId)
    .sort((a, b) => a.order - b.order || a.code.localeCompare(b.code));
  const rows: QueueRow[] = [];
  for (const course of list) {
    const papers = readings
      .filter((reading) => reading.courseId === course.id)
      .sort((a, b) => Number(Boolean(b.loved)) - Number(Boolean(a.loved)) || a.order - b.order);
    for (const reading of papers) rows.push({ course, reading });
  }
  return rows;
}

export function termReadingIds(courses: Course[], readings: Reading[], termId: string): Set<string> {
  const courseIds = new Set(courses.filter((course) => course.termId === termId).map((course) => course.id));
  return new Set(readings.filter((reading) => courseIds.has(reading.courseId)).map((reading) => reading.id));
}

export function earnedOn(entries: Entry[], date: string, ids: Set<string>): number {
  let sum = 0;
  for (const entry of entries) {
    if (entry.date === date && ids.has(entry.readingId)) sum += entry.minutes;
  }
  return sum;
}

export function syllabusRemaining(rows: QueueRow[], entries: Entry[]): number {
  let sum = 0;
  for (const row of rows) sum += remainingMinutes(row.reading, entries);
  return sum;
}

/**
 * A scheduled day is kept when the sitting's minutes were logged, or when the
 * last of the syllabus was finished early. Days that are not on the schedule
 * never break a streak.
 */
export function dayIsKept(
  date: string,
  entries: Entry[],
  ids: Set<string>,
  durationMin: number,
  remainingNow: number,
): boolean {
  const earned = earnedOn(entries, date, ids);
  if (earned >= durationMin) return true;
  if (earned > 0 && remainingNow === 0) return true;
  return false;
}

export function planToday(opts: {
  now: Date;
  schedule: Schedule;
  courses: Course[];
  readings: Reading[];
  entries: Entry[];
  termId: string;
  /** Ignore minutes already sat today and plan another full hour. */
  freshBlock?: boolean;
}): Slice[] {
  const ids = termReadingIds(opts.courses, opts.readings, opts.termId);
  const slot = slotOn(opts.schedule, opts.now);
  const earned = opts.freshBlock ? 0 : earnedOn(opts.entries, dayKey(opts.now), ids);
  let budget = Math.max(0, slot.durationMin - earned);
  const slices: Slice[] = [];
  for (const row of orderedQueue(opts.courses, opts.readings, opts.termId)) {
    if (budget <= 0) break;
    const left = remainingMinutes(row.reading, opts.entries);
    if (left <= 0) continue;
    const take = Math.min(left, budget);
    slices.push({
      readingId: row.reading.id,
      courseId: row.course.id,
      code: row.course.code,
      courseTitle: row.course.title,
      title: row.reading.title,
      cite: row.reading.cite,
      minutes: take,
      remaining: left,
    });
    budget -= take;
  }
  return slices;
}

export type StreakStats = {
  current: number;
  longest: number;
  todayKept: boolean;
  todayScheduled: boolean;
};

export function computeStreaks(
  now: Date,
  schedule: Schedule,
  entries: Entry[],
  ids: Set<string>,
  remainingNow: number,
): StreakStats {
  const today = dayKey(now);
  const todayScheduled = slotOn(schedule, now).on;
  const kept = (key: string) => dayIsKept(key, entries, ids, slotOn(schedule, parseKey(key)).durationMin, remainingNow);
  const todayKept = todayScheduled && kept(today);

  let current = 0;
  let cursor = startOfDay(now);
  if (!todayScheduled || !todayKept) cursor = addDays(cursor, -1);
  for (let i = 0; i < 500; i += 1) {
    if (slotOn(schedule, cursor).on) {
      if (kept(dayKey(cursor))) current += 1;
      else break;
    }
    cursor = addDays(cursor, -1);
  }

  let longest = 0;
  let run = 0;
  const dated = entries.filter((entry) => ids.has(entry.readingId)).map((entry) => entry.date);
  if (dated.length > 0) {
    const start = parseKey(dated.reduce((a, b) => (a < b ? a : b)));
    const end = startOfDay(now);
    for (let d = start; d.getTime() <= end.getTime(); d = addDays(d, 1)) {
      if (!slotOn(schedule, d).on) continue;
      const key = dayKey(d);
      if (kept(key)) {
        run += 1;
        if (run > longest) longest = run;
      } else if (key !== today) {
        run = 0;
      }
    }
  }
  if (current > longest) longest = current;

  return { current, longest, todayKept, todayScheduled };
}

export type WeekCell = {
  key: string;
  label: string;
  scheduled: boolean;
  kept: boolean;
  isToday: boolean;
  isFuture: boolean;
};

export function thisWeek(
  now: Date,
  schedule: Schedule,
  entries: Entry[],
  ids: Set<string>,
  remainingNow: number,
): WeekCell[] {
  const monday = mondayOf(now);
  const today = dayKey(now);
  const cells: WeekCell[] = [];
  for (let i = 0; i < 7; i += 1) {
    const date = addDays(monday, i);
    const key = dayKey(date);
    cells.push({
      key,
      label: formatShortWeekday(date).slice(0, 2),
      scheduled: slotOn(schedule, date).on,
      kept: dayIsKept(key, entries, ids, slotOn(schedule, date).durationMin, remainingNow),
      isToday: key === today,
      isFuture: date.getTime() > startOfDay(now).getTime(),
    });
  }
  return cells;
}

export type DayPoint = {
  key: string;
  label: string;
  minutes: number;
  isToday: boolean;
};

export function recentDays(
  now: Date,
  count: number,
  entries: Entry[],
  ids: Set<string>,
): DayPoint[] {
  const today = dayKey(now);
  const points: DayPoint[] = [];
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = addDays(now, -i);
    const key = dayKey(date);
    points.push({
      key,
      label: formatShortWeekday(date).slice(0, 2),
      minutes: earnedOn(entries, key, ids),
      isToday: key === today,
    });
  }
  return points;
}

export type CourseStat = {
  course: Course;
  total: number;
  logged: number;
  done: number;
  count: number;
};

export function courseStats(courses: Course[], readings: Reading[], entries: Entry[], termId: string): CourseStat[] {
  return courses
    .filter((course) => course.termId === termId)
    .sort((a, b) => a.order - b.order)
    .map((course) => {
      const papers = readings.filter((reading) => reading.courseId === course.id);
      let total = 0;
      let logged = 0;
      let done = 0;
      for (const paper of papers) {
        total += paper.minutes;
        const got = Math.min(paper.minutes, loggedMinutes(paper.id, entries));
        logged += got;
        if (paper.minutes > 0 && got >= paper.minutes) done += 1;
      }
      return { course, total, logged, done, count: papers.length };
    });
}

export function minutesThisTerm(entries: Entry[], ids: Set<string>): number {
  let sum = 0;
  for (const entry of entries) {
    if (ids.has(entry.readingId)) sum += entry.minutes;
  }
  return sum;
}

export type TodayEntry = {
  id: string;
  readingId: string;
  minutes: number;
  title: string;
  code: string;
};

export function entriesToday(
  now: Date,
  entries: Entry[],
  courses: Course[],
  readings: Reading[],
  termId: string,
): TodayEntry[] {
  const key = dayKey(now);
  const rows = orderedQueue(courses, readings, termId);
  const byId = new Map(rows.map((row) => [row.reading.id, row]));
  return entries
    .filter((entry) => entry.date === key && byId.has(entry.readingId))
    .map((entry) => {
      const row = byId.get(entry.readingId)!;
      return {
        id: entry.id,
        readingId: entry.readingId,
        minutes: entry.minutes,
        title: row.reading.title,
        code: row.course.code,
      };
    });
}

export type ParsedCourse = {
  code: string;
  title: string;
  readings: { title: string; cite: string; minutes: number }[];
};

export function parseSyllabus(text: string): ParsedCourse[] {
  const courses: ParsedCourse[] = [];
  let current: ParsedCourse | null = null;
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("//")) continue;
    if (line.startsWith("#")) {
      const rest = line.slice(1).trim();
      const split = rest.match(/^([A-Za-z]{2,8}\s*\d{2,4}[A-Za-z]?)\s*[—–\-:]\s*(.+)$/);
      const loose = rest.match(/^([A-Za-z]{2,8}\s*\d{2,4}[A-Za-z]?)\s+(.+)$/);
      const match = split ?? loose;
      const code = (match ? match[1] : rest.slice(0, 16)).replace(/\s+/g, " ").toUpperCase();
      const title = (match ? match[2] : "Untitled course").trim();
      current = { code: code.slice(0, 16), title: title.slice(0, 80), readings: [] };
      courses.push(current);
      continue;
    }
    if (!current) {
      current = { code: "READ", title: "General reading", readings: [] };
      courses.push(current);
    }
    const strict = line.match(/^(.*)\s*[|·•]\s*(\d{1,3})\s*(?:minutes|minute|mins|min|m)?\s*$/i);
    if (strict) {
      const minutes = clamp(Number(strict[2]), 5, 180);
      const bits = strict[1].trim().split(/\s*[|·•]\s*/);
      current.readings.push({
        title: (bits[0] || "Reading").slice(0, 120),
        cite: bits.slice(1).join(" · ").slice(0, 120),
        minutes,
      });
    } else {
      current.readings.push({ title: line.slice(0, 120), cite: "", minutes: 30 });
    }
  }
  return courses.filter((course) => course.title.length > 0);
}

export function syllabusText(courses: Course[], readings: Reading[], termId: string): string {
  const lines: string[] = [];
  const list = courses
    .filter((course) => course.termId === termId)
    .sort((a, b) => a.order - b.order);
  for (const course of list) {
    lines.push(`# ${course.code} — ${course.title}`);
    const papers = readings
      .filter((reading) => reading.courseId === course.id)
      .sort((a, b) => a.order - b.order);
    for (const paper of papers) {
      const cite = paper.cite ? ` | ${paper.cite}` : "";
      lines.push(`${paper.title}${cite} | ${paper.minutes}`);
    }
    lines.push("");
  }
  return lines.join("\n").trim();
}

export function nextBell(now: Date, schedule: Schedule): Date {
  for (let i = 0; i < 8; i += 1) {
    const day = addDays(now, i);
    const slot = slotOn(schedule, day);
    if (!slot.on) continue;
    const at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), slot.hour, slot.minute, 0, 0);
    if (at.getTime() > now.getTime()) return at;
  }
  const fallback = slotOn(schedule, now);
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), fallback.hour, fallback.minute, 0, 0);
}

export type BellPhase =
  | { kind: "off"; next: Date }
  | { kind: "upcoming"; at: Date }
  | { kind: "due"; at: Date }
  | { kind: "kept"; at: Date }
  | { kind: "unscheduled" };

export function bellPhase(now: Date, schedule: Schedule, todayKept: boolean, todayScheduled: boolean): BellPhase {
  if (!anyDayOn(schedule)) return { kind: "unscheduled" };
  const slot = slotOn(schedule, now);
  const at = new Date(now.getFullYear(), now.getMonth(), now.getDate(), slot.hour, slot.minute, 0, 0);
  if (!todayScheduled) return { kind: "off", next: nextBell(now, schedule) };
  if (todayKept) return { kind: "kept", at };
  if (now.getTime() < at.getTime()) return { kind: "upcoming", at };
  return { kind: "due", at };
}
