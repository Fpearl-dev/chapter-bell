export const APP_NAME = "Chapter Bell";

export type Term = {
  id: string;
  name: string;
};

export type Course = {
  id: string;
  termId: string;
  code: string;
  title: string;
  lecturer: string;
  order: number;
};

export type Reading = {
  id: string;
  courseId: string;
  title: string;
  cite: string;
  minutes: number;
  order: number;
  loved?: boolean;
};

export type Entry = {
  id: string;
  readingId: string;
  date: string;
  minutes: number;
};

export type DaySlot = {
  on: boolean;
  hour: number;
  minute: number;
  durationMin: number;
};

export type Schedule = {
  /** Index 0 is Sunday … 6 is Saturday. */
  slots: DaySlot[];
  notify: boolean;
};

export type Persisted = {
  terms: Term[];
  courses: Course[];
  readings: Reading[];
  entries: Entry[];
  schedule: Schedule;
  activeTermId: string;
  seeded: boolean;
};

export type Sitting = {
  readingId: string;
  planned: number;
  accumulatedMs: number;
  runningSince: number | null;
};
