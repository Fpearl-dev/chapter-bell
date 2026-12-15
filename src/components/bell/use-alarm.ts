import { useEffect } from "react";
import { dayKey } from "@/lib/bell/dates";
import { bellPhase, computeStreaks, orderedQueue, planToday, slotOn, syllabusRemaining, termReadingIds } from "@/lib/bell/logic";
import {
  alreadyRangToday,
  bellPermission,
  lastNagAt,
  markNag,
  markRangToday,
  MISSED_AFTER_MS,
  NAG_EVERY_MS,
  nagBuzz,
  playChime,
  playNag,
  showBell,
} from "@/lib/bell/notify";
import { useBell } from "@/lib/bell/store";

type BadgeNavigator = Navigator & {
  setAppBadge?: (count?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

export function useAlarm(): void {
  const notify = useBell((state) => state.schedule.notify);
  const slotsKey = useBell((state) => JSON.stringify(state.schedule.slots));

  useEffect(() => {
    if (!notify) return;

    const tick = () => {
      if (bellPermission() !== "granted") return;
      const now = new Date();
      const state = useBell.getState();
      const ids = termReadingIds(state.courses, state.readings, state.activeTermId);
      const rows = orderedQueue(state.courses, state.readings, state.activeTermId);
      const remaining = syllabusRemaining(rows, state.entries);
      const streaks = computeStreaks(now, state.schedule, state.entries, ids, remaining);
      const badge = navigator as BadgeNavigator;
      if (streaks.todayKept) {
        void badge.clearAppBadge?.();
        return;
      }
      const phase = bellPhase(now, state.schedule, streaks.todayKept, streaks.todayScheduled);
      if (phase.kind !== "due") return;
      const late = now.getTime() - phase.at.getTime();
      if (late < 0 || late > 14 * 60 * 60 * 1000) return;
      const missed = late >= MISSED_AFTER_MS;
      const key = dayKey(now);
      if (!missed) {
        if (alreadyRangToday(key) || late > 6 * 60 * 60 * 1000) return;
      } else if (now.getTime() - lastNagAt() < NAG_EVERY_MS) {
        return;
      }
      const plan = planToday({
        now,
        schedule: state.schedule,
        courses: state.courses,
        readings: state.readings,
        entries: state.entries,
        termId: state.activeTermId,
      });
      const first = plan[0];
      const minutes = slotOn(state.schedule, now).durationMin;
      const body = !first
        ? `${minutes} minutes are still open.`
        : missed
          ? `${first.code} is still unread. ${first.title}. The bell will keep going until you sit.`
          : plan.length > 1
            ? `${first.code} · ${first.title}, then ${plan.length - 1} more. ${minutes} minutes are open.`
            : `${first.code} · ${first.title}. ${minutes} minutes are open.`;
      void showBell(body, {
        title: missed ? `Missed · ${first?.code ?? "Chapter Bell"}` : "Chapter Bell",
        missed,
      });
      if (missed) markNag(now.getTime());
      else markRangToday(key);
      void badge.setAppBadge?.(missed ? plan.length || 1 : 1);
      if (document.visibilityState === "visible") {
        if (missed) {
          playNag();
          nagBuzz();
        } else {
          playChime();
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 20000);
    window.addEventListener("focus", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [notify, slotsKey]);
}
