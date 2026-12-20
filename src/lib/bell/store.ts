import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { dayKey } from "./dates";
import { uid } from "./ids";
import { clamp, parseSyllabus, remainingMinutes } from "./logic";
import { clampSlot, makeSchedule, normalizeSchedule } from "./schedule";
import { createSample } from "./sample";
import type { Course, DaySlot, Entry, Persisted, Reading, Sitting, Term } from "./types";

type DraftCourse = { code: string; title: string; lecturer: string };
type DraftReading = { title: string; cite: string; minutes: number };

type Actions = {
  loadSample: (now: Date) => void;
  beginYear: (name: string, wipe: boolean) => void;
  renameTerm: (id: string, name: string) => void;
  setActiveTerm: (id: string) => void;
  removeTerm: (id: string) => void;
  dismissSample: () => void;
  addCourse: (draft: DraftCourse) => string;
  updateCourse: (id: string, draft: DraftCourse) => void;
  removeCourse: (id: string) => void;
  moveCourse: (id: string, dir: -1 | 1) => void;
  addReading: (courseId: string, draft: DraftReading) => void;
  updateReading: (id: string, draft: DraftReading) => void;
  removeReading: (id: string) => void;
  toggleLoved: (id: string) => void;
  moveReading: (id: string, dir: -1 | 1) => void;
  importSyllabus: (text: string) => number;
  logMinutes: (readingId: string, minutes: number) => void;
  undoEntry: (entryId: string) => void;
  setNotify: (notify: boolean) => void;
  setDay: (dow: number, patch: Partial<DaySlot>) => void;
  toggleDay: (dow: number) => void;
  startSitting: (readingId: string, planned: number) => void;
  pauseSitting: () => void;
  resumeSitting: () => void;
  clearSitting: () => void;
};

export type BellState = Persisted & { sitting: Sitting | null } & Actions;

const EMPTY_SCHEDULE = makeSchedule();

function swapOrder<T extends { id: string; order: number }>(items: T[], id: string, dir: -1 | 1): T[] {
  const sorted = items.slice().sort((a, b) => a.order - b.order);
  const index = sorted.findIndex((item) => item.id === id);
  const next = index + dir;
  if (index < 0 || next < 0 || next >= sorted.length) return items;
  const a = sorted[index];
  const b = sorted[next];
  if (!a || !b) return items;
  return items.map((item) => {
    if (item.id === a.id) return { ...item, order: b.order };
    if (item.id === b.id) return { ...item, order: a.order };
    return item;
  });
}

function clean(value: string, max: number): string {
  return value.trim().slice(0, max);
}

export const useBell = create<BellState>()(
  persist(
    (set, get) => ({
      terms: [],
      courses: [],
      readings: [],
      entries: [],
      schedule: EMPTY_SCHEDULE,
      activeTermId: "",
      seeded: false,
      sitting: null,

      loadSample: (now) => {
        const sample = createSample(now);
        set({ ...sample, sitting: null });
      },

      beginYear: (name, wipe) => {
        const id = uid();
        const term: Term = { id, name: clean(name, 40) || "New year" };
        if (wipe) {
          set({
            terms: [term],
            courses: [],
            readings: [],
            entries: [],
            activeTermId: id,
            seeded: false,
            sitting: null,
          });
          return;
        }
        set((state) => ({
          terms: [...state.terms, term],
          activeTermId: id,
          seeded: false,
          sitting: null,
        }));
      },

      renameTerm: (id, name) => {
        const next = clean(name, 40);
        if (!next) return;
        set((state) => ({
          terms: state.terms.map((term) => (term.id === id ? { ...term, name: next } : term)),
        }));
      },

      setActiveTerm: (id) => {
        if (!get().terms.some((term) => term.id === id)) return;
        set({ activeTermId: id, sitting: null });
      },

      removeTerm: (id) => {
        const state = get();
        if (state.terms.length < 2) return;
        const courseIds = new Set(state.courses.filter((course) => course.termId === id).map((course) => course.id));
        const readingIds = new Set(
          state.readings.filter((reading) => courseIds.has(reading.courseId)).map((reading) => reading.id),
        );
        const terms = state.terms.filter((term) => term.id !== id);
        const activeTermId = state.activeTermId === id ? (terms[0]?.id ?? "") : state.activeTermId;
        set({
          terms,
          activeTermId,
          courses: state.courses.filter((course) => course.termId !== id),
          readings: state.readings.filter((reading) => !courseIds.has(reading.courseId)),
          entries: state.entries.filter((entry) => !readingIds.has(entry.readingId)),
          sitting: null,
        });
      },

      dismissSample: () => set({ seeded: false }),

      addCourse: (draft) => {
        const code = clean(draft.code, 16).toUpperCase();
        const title = clean(draft.title, 80);
        if (!code || !title) return "";
        const state = get();
        const order = state.courses.filter((course) => course.termId === state.activeTermId).length;
        const id = uid();
        const course: Course = {
          id,
          termId: state.activeTermId,
          code,
          title,
          lecturer: clean(draft.lecturer, 60),
          order,
        };
        set({ courses: [...state.courses, course] });
        return id;
      },

      updateCourse: (id, draft) => {
        const code = clean(draft.code, 16).toUpperCase();
        const title = clean(draft.title, 80);
        if (!code || !title) return;
        set((state) => ({
          courses: state.courses.map((course) =>
            course.id === id ? { ...course, code, title, lecturer: clean(draft.lecturer, 60) } : course,
          ),
        }));
      },

      removeCourse: (id) => {
        const state = get();
        const readingIds = new Set(
          state.readings.filter((reading) => reading.courseId === id).map((reading) => reading.id),
        );
        set({
          courses: state.courses.filter((course) => course.id !== id),
          readings: state.readings.filter((reading) => reading.courseId !== id),
          entries: state.entries.filter((entry) => !readingIds.has(entry.readingId)),
          sitting: state.sitting && readingIds.has(state.sitting.readingId) ? null : state.sitting,
        });
      },

      moveCourse: (id, dir) => {
        const state = get();
        const course = state.courses.find((item) => item.id === id);
        if (!course) return;
        const siblings = state.courses.filter((item) => item.termId === course.termId);
        const moved = swapOrder(siblings, id, dir);
        const byId = new Map(moved.map((item) => [item.id, item]));
        set({
          courses: state.courses.map((item) => byId.get(item.id) ?? item),
        });
      },

      addReading: (courseId, draft) => {
        const title = clean(draft.title, 120);
        if (!title) return;
        const state = get();
        const order = state.readings.filter((reading) => reading.courseId === courseId).length;
        const reading: Reading = {
          id: uid(),
          courseId,
          title,
          cite: clean(draft.cite, 120),
          minutes: clamp(Math.round(draft.minutes) || 30, 5, 180),
          order,
        };
        set({ readings: [...state.readings, reading] });
      },

      updateReading: (id, draft) => {
        const title = clean(draft.title, 120);
        if (!title) return;
        set((state) => ({
          readings: state.readings.map((reading) =>
            reading.id === id
              ? {
                  ...reading,
                  title,
                  cite: clean(draft.cite, 120),
                  minutes: clamp(Math.round(draft.minutes) || reading.minutes, 5, 180),
                }
              : reading,
          ),
        }));
      },

      removeReading: (id) => {
        set((state) => ({
          readings: state.readings.filter((reading) => reading.id !== id),
          entries: state.entries.filter((entry) => entry.readingId !== id),
          sitting: state.sitting?.readingId === id ? null : state.sitting,
        }));
      },

      toggleLoved: (id) => {
        set((state) => ({
          readings: state.readings.map((reading) =>
            reading.id === id ? { ...reading, loved: !reading.loved } : reading,
          ),
        }));
      },

      moveReading: (id, dir) => {
        const state = get();
        const reading = state.readings.find((item) => item.id === id);
        if (!reading) return;
        const siblings = state.readings.filter((item) => item.courseId === reading.courseId);
        const moved = swapOrder(siblings, id, dir);
        const byId = new Map(moved.map((item) => [item.id, item]));
        set({ readings: state.readings.map((item) => byId.get(item.id) ?? item) });
      },

      importSyllabus: (text) => {
        const parsed = parseSyllabus(text);
        if (parsed.length === 0) return 0;
        const state = get();
        const courses = state.courses.slice();
        const readings = state.readings.slice();
        let added = 0;
        let order = courses.filter((course) => course.termId === state.activeTermId).length;
        for (const item of parsed) {
          const courseId = uid();
          courses.push({
            id: courseId,
            termId: state.activeTermId,
            code: item.code,
            title: item.title,
            lecturer: "",
            order,
          });
          order += 1;
          item.readings.forEach((paper, index) => {
            readings.push({
              id: uid(),
              courseId,
              title: paper.title,
              cite: paper.cite,
              minutes: paper.minutes,
              order: index,
            });
            added += 1;
          });
        }
        set({ courses, readings, seeded: false });
        return added;
      },

      logMinutes: (readingId, minutes) => {
        const state = get();
        const reading = state.readings.find((item) => item.id === readingId);
        if (!reading) return;
        const left = remainingMinutes(reading, state.entries);
        const take = Math.min(left, Math.max(0, Math.round(minutes)));
        if (take <= 0) return;
        const entry: Entry = { id: uid(), readingId, date: dayKey(), minutes: take };
        const done = left - take <= 0;
        set({
          entries: [...state.entries, entry],
          sitting: done && state.sitting?.readingId === readingId ? null : state.sitting,
        });
      },

      undoEntry: (entryId) => {
        set((state) => ({ entries: state.entries.filter((entry) => entry.id !== entryId) }));
      },

      setNotify: (notify) => {
        set((state) => ({ schedule: { ...state.schedule, notify } }));
      },

      setDay: (dow, patch) => {
        if (dow < 0 || dow > 6) return;
        set((state) => ({
          schedule: {
            ...state.schedule,
            slots: state.schedule.slots.map((slot, index) =>
              index === dow ? clampSlot({ ...slot, ...patch }) : slot,
            ),
          },
        }));
      },

      toggleDay: (dow) => {
        const slot = get().schedule.slots[dow];
        if (!slot) return;
        get().setDay(dow, { on: !slot.on });
      },

      startSitting: (readingId, planned) => {
        set({
          sitting: {
            readingId,
            planned: clamp(Math.round(planned), 1, 180),
            accumulatedMs: 0,
            runningSince: Date.now(),
          },
        });
      },

      pauseSitting: () => {
        const sitting = get().sitting;
        if (!sitting?.runningSince) return;
        set({
          sitting: {
            ...sitting,
            accumulatedMs: sitting.accumulatedMs + (Date.now() - sitting.runningSince),
            runningSince: null,
          },
        });
      },

      resumeSitting: () => {
        const sitting = get().sitting;
        if (!sitting || sitting.runningSince) return;
        set({ sitting: { ...sitting, runningSince: Date.now() } });
      },

      clearSitting: () => set({ sitting: null }),
    }),
    {
      name: "chapter-bell-v1",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      merge: (persisted, current) => {
        const saved = (persisted ?? {}) as Partial<Persisted>;
        return {
          ...current,
          ...saved,
          schedule: normalizeSchedule(saved.schedule ?? current.schedule),
        };
      },
      partialize: (state) => ({
        terms: state.terms,
        courses: state.courses,
        readings: state.readings,
        entries: state.entries,
        schedule: state.schedule,
        activeTermId: state.activeTermId,
        seeded: state.seeded,
      }),
    },
  ),
);
