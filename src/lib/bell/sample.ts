import { addDays, dayKey, parseKey, termNameFor } from "./dates";
import { uid } from "./ids";
import { makeSchedule } from "./schedule";
import type { Course, Entry, Persisted, Reading } from "./types";

const SCHEDULE = makeSchedule();

const BLUEPRINT: Array<{
  code: string;
  title: string;
  lecturer: string;
  papers: Array<{ title: string; cite: string; minutes: number }>;
}> = [
  {
    code: "ECON 201",
    title: "Intermediate Microeconomics",
    lecturer: "Dr. Adeyemi",
    papers: [
      { title: "Preferences", cite: "Varian, ch. 4 · pp. 54–72", minutes: 30 },
      { title: "Utility", cite: "Varian, ch. 5 · pp. 73–94", minutes: 35 },
      { title: "Problem set 2", cite: "Consumer theory", minutes: 40 },
      { title: "Demand", cite: "Varian, ch. 6 · pp. 95–120", minutes: 35 },
      { title: "Giffen goods note", cite: "Seminar response", minutes: 25 },
    ],
  },
  {
    code: "HIST 318",
    title: "Atlantic Worlds",
    lecturer: "Prof. Okonkwo",
    papers: [
      { title: "The Atlantic trade", cite: "Thornton, ch. 2 · pp. 34–71", minutes: 45 },
      { title: "Equiano, excerpts", cite: "Interesting Narrative · pp. 12–40", minutes: 30 },
      { title: "Birth of the Modern World", cite: "Bayly, ch. 3 excerpt", minutes: 40 },
      { title: "Seminar response", cite: "500 words", minutes: 25 },
    ],
  },
  {
    code: "STAT 315",
    title: "Statistical Learning",
    lecturer: "Dr. Berger",
    papers: [
      { title: "What is statistical learning?", cite: "ISL, ch. 2 · pp. 15–28", minutes: 30 },
      { title: "Linear regression", cite: "ISL, ch. 3 · pp. 59–82", minutes: 50 },
      { title: "Problem set 1", cite: "Applied exercises", minutes: 40 },
      { title: "Bias and variance", cite: "Lecture 4 notes", minutes: 25 },
    ],
  },
];

/** A finished run of weekday sittings, leaving today's hour still open. */
export function createSample(now: Date): Persisted {
  const termId = uid();
  const courses: Course[] = [];
  const readings: Reading[] = [];

  BLUEPRINT.forEach((item, courseIndex) => {
    const courseId = uid();
    courses.push({
      id: courseId,
      termId,
      code: item.code,
      title: item.title,
      lecturer: item.lecturer,
      order: courseIndex,
    });
    item.papers.forEach((paper, readingIndex) => {
      readings.push({
        id: uid(),
        courseId,
        title: paper.title,
        cite: paper.cite,
        minutes: paper.minutes,
        order: readingIndex,
      });
    });
  });

  const dates: string[] = [];
  for (let i = 1; dates.length < 6 && i < 40; i += 1) {
    const date = addDays(now, -i);
    if (SCHEDULE.slots[date.getDay()]?.on) dates.push(dayKey(date));
  }
  dates.reverse();

  const entries: Entry[] = [];
  let index = 0;
  let used = 0;
  for (const date of dates) {
    let budget = SCHEDULE.slots[parseKey(date).getDay()]?.durationMin ?? 45;
    while (budget > 0 && index < readings.length) {
      const reading = readings[index];
      if (!reading) break;
      const left = reading.minutes - used;
      if (left <= 0) {
        index += 1;
        used = 0;
        continue;
      }
      const take = Math.min(left, budget);
      entries.push({ id: uid(), readingId: reading.id, date, minutes: take });
      used += take;
      budget -= take;
      if (used >= reading.minutes) {
        index += 1;
        used = 0;
      }
    }
  }

  return {
    terms: [{ id: termId, name: termNameFor(now) }],
    courses,
    readings,
    entries,
    schedule: SCHEDULE,
    activeTermId: termId,
    seeded: true,
  };
}
