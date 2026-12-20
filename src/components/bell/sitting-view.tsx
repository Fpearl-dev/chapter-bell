import { useEffect, useRef } from "react";
import { Pause, Play } from "lucide-react";
import { formatClock } from "@/lib/bell/dates";
import { remainingMinutes } from "@/lib/bell/logic";
import { playChime, tapBuzz } from "@/lib/bell/notify";
import { useBell } from "@/lib/bell/store";
import { useSittingElapsed } from "./use-elapsed";
import { Button } from "./ui";

export function SittingView({ onClose }: { onClose: () => void }) {
  const sitting = useBell((state) => state.sitting);
  const readings = useBell((state) => state.readings);
  const courses = useBell((state) => state.courses);
  const entries = useBell((state) => state.entries);
  const pauseSitting = useBell((state) => state.pauseSitting);
  const resumeSitting = useBell((state) => state.resumeSitting);
  const clearSitting = useBell((state) => state.clearSitting);
  const logMinutes = useBell((state) => state.logMinutes);
  const elapsed = useSittingElapsed();
  const chimed = useRef(false);

  const reading = readings.find((item) => item.id === sitting?.readingId);
  const course = courses.find((item) => item.id === reading?.courseId);

  useEffect(() => {
    if (!sitting?.runningSince || !reading) return;
    if (elapsed < sitting.planned * 60_000) return;
    if (chimed.current) return;
    chimed.current = true;
    pauseSitting();
    playChime();
    tapBuzz();
  }, [elapsed, pauseSitting, reading, sitting]);

  if (!sitting || !reading || !course) return null;

  const paper = reading;
  const subject = course;
  const leftMs = Math.max(0, sitting.planned * 60_000 - elapsed);
  const done = leftMs === 0;
  const canLog = elapsed >= 30_000;
  const sat = done ? sitting.planned : Math.max(1, Math.round(elapsed / 60_000));
  const leftOnPaper = remainingMinutes(paper, entries);

  function log() {
    logMinutes(paper.id, Math.min(leftOnPaper, sat));
    clearSitting();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto text-ink">
      <div className="glass-veil absolute inset-0" />
      <div className="sitting-sheet glass-sheet relative mx-auto my-6 flex max-w-lg flex-col rounded-card px-5 pt-8 pb-10">
        <p className="text-xs tracking-widest text-binding uppercase">{subject.code}</p>
        <h1 className="mt-3 font-display text-4xl leading-tight">{paper.title}</h1>
        {paper.cite ? <p className="mt-2 text-sm text-muted">{paper.cite}</p> : null}
        <p className="mt-6 text-sm text-muted">
          {done ? "The hour for this paper is up." : `${subject.title}. Sit with it, then mark what you read.`}
        </p>

        <p className="mt-10 text-center font-display text-7xl tabular-nums">{formatClock(leftMs)}</p>
        <p className="mt-2 text-center text-sm text-muted">
          {leftOnPaper} min still on this paper
        </p>

        <div className="mt-10 flex flex-col gap-3">
          {!done ? (
            <Button
              tone="line"
              onClick={() => (sitting.runningSince ? pauseSitting() : resumeSitting())}
            >
              {sitting.runningSince ? <Pause className="size-4" /> : <Play className="size-4" />}
              {sitting.runningSince ? "Pause" : "Resume"}
            </Button>
          ) : null}
          <Button disabled={!canLog || leftOnPaper <= 0} onClick={log}>
            {done ? `Log ${Math.min(leftOnPaper, sat)} min` : canLog ? `Log ${Math.min(leftOnPaper, sat)} min sat` : "Sit a moment, then log"}
          </Button>
          <Button
            tone="ghost"
            onClick={() => {
              clearSitting();
              onClose();
            }}
          >
            Discard timer
          </Button>
          <Button tone="line" onClick={onClose}>
            Back to today
          </Button>
        </div>
      </div>
    </div>
  );
}
