import { useEffect, useState } from "react";
import { useBell } from "@/lib/bell/store";

export function useSittingElapsed(): number {
  const sitting = useBell((state) => state.sitting);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!sitting?.runningSince) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [sitting?.runningSince]);

  if (!sitting) return 0;
  const live = sitting.runningSince ? Math.max(0, now - sitting.runningSince) : 0;
  return sitting.accumulatedMs + live;
}
