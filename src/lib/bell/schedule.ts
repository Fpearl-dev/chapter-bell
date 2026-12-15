import type { DaySlot, Schedule } from "./types";

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function clampSlot(slot: DaySlot): DaySlot {
  return {
    on: Boolean(slot.on),
    hour: clamp(slot.hour, 0, 23),
    minute: clamp(slot.minute, 0, 59),
    durationMin: clamp(slot.durationMin, 15, 180),
  };
}

export function makeSchedule(opts?: {
  hour?: number;
  minute?: number;
  durationMin?: number;
  days?: number[];
  notify?: boolean;
}): Schedule {
  const hour = opts?.hour ?? 19;
  const minute = opts?.minute ?? 30;
  const durationMin = opts?.durationMin ?? 45;
  const days = new Set(opts?.days ?? [1, 2, 3, 4, 5]);
  return {
    notify: Boolean(opts?.notify),
    slots: [0, 1, 2, 3, 4, 5, 6].map((dow) =>
      clampSlot({ on: days.has(dow), hour, minute, durationMin }),
    ),
  };
}

function isSlot(value: unknown): value is DaySlot {
  if (!value || typeof value !== "object") return false;
  const slot = value as Partial<DaySlot>;
  return typeof slot.hour === "number" && typeof slot.minute === "number" && typeof slot.durationMin === "number";
}

/** Accepts the current shape and the older single-hour schedule. */
export function normalizeSchedule(raw: unknown): Schedule {
  if (raw && typeof raw === "object" && Array.isArray((raw as Schedule).slots)) {
    const saved = raw as Schedule;
    const slots = [0, 1, 2, 3, 4, 5, 6].map((dow) => {
      const slot = saved.slots[dow];
      return isSlot(slot) ? clampSlot(slot) : clampSlot({ on: false, hour: 19, minute: 30, durationMin: 45 });
    });
    return { notify: Boolean(saved.notify), slots };
  }
  const legacy = (raw ?? {}) as {
    hour?: number;
    minute?: number;
    durationMin?: number;
    days?: number[];
    notify?: boolean;
  };
  return makeSchedule({
    hour: legacy.hour,
    minute: legacy.minute,
    durationMin: legacy.durationMin,
    days: Array.isArray(legacy.days) ? legacy.days : undefined,
    notify: legacy.notify,
  });
}
