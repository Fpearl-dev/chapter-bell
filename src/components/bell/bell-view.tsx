import { useEffect, useState } from "react";
import { formatBell, weekdayInitial } from "@/lib/bell/dates";
import { anyDayOn, nextBell } from "@/lib/bell/logic";
import {
  bellPermission,
  playChime,
  requestBellPermission,
  showBell,
  tapBuzz,
  type BellPermission,
} from "@/lib/bell/notify";
import { useBell } from "@/lib/bell/store";
import { Button, fieldClass } from "./ui";
import { cn } from "@/lib/cn";

const LENGTHS = [25, 30, 45, 60, 90];

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function installedApp(): boolean {
  const nav = navigator as Navigator & { standalone?: boolean };
  return nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function BellView() {
  const schedule = useBell((state) => state.schedule);
  const setNotify = useBell((state) => state.setNotify);
  const setDay = useBell((state) => state.setDay);
  const toggleDay = useBell((state) => state.toggleDay);
  const [permission, setPermission] = useState<BellPermission>("default");
  const [installed, setInstalled] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPrompt | null>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    setPermission(bellPermission());
    setInstalled(installedApp());
    const onPrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPrompt);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  const next = nextBell(new Date(), schedule);
  const scheduled = anyDayOn(schedule);

  async function enable(nextOn: boolean) {
    if (!nextOn) {
      setNotify(false);
      setNote("The bell stays quiet.");
      const badge = navigator as Navigator & { clearAppBadge?: () => Promise<void> };
      void badge.clearAppBadge?.();
      return;
    }
    const result = await requestBellPermission();
    setPermission(result);
    if (result === "granted") {
      setNotify(true);
      setNote("Allowed. You’ll get the course and the paper when the hour opens.");
      return;
    }
    if (result === "unsupported") {
      setNote("This browser can’t show notifications. The sitting still waits in the app.");
      return;
    }
    setNote("Notifications are blocked. Allow them for this app in the phone’s settings, then try again.");
  }

  async function testBell() {
    const result = await requestBellPermission();
    setPermission(result);
    if (result !== "granted") {
      setNote("Allow notifications first, then send the test again.");
      return;
    }
    await showBell("ECON 201 · Preferences. 45 minutes are open.");
    playChime();
    tapBuzz();
    setNote("Test sent. If you don’t see it, check the phone’s notification shade.");
  }

  return (
    <div className="rise">
      <p className="text-sm text-muted">Free hour</p>
      <h1 className="mt-2 font-display text-4xl leading-none">The bell</h1>
      <p className="mt-3 text-pretty text-sm text-muted">
        {scheduled
          ? `Each day can ring at its own hour. Next ring ${next.toLocaleDateString("en-GB", { weekday: "long" })} at ${formatBell(next.getHours(), next.getMinutes())}.`
          : "Every day is off. Turn one on when you have a free hour."}
      </p>

      <div className="mt-6 space-y-3">
        <p className="text-sm text-muted">A day you leave off never breaks the streak.</p>
        <ul className="space-y-2">
          {schedule.slots.map((slot, dow) => (
            <li key={dow} className="glass flex flex-wrap items-center gap-2 rounded-card px-3 py-3">
              <button
                type="button"
                aria-pressed={slot.on}
                onClick={() => toggleDay(dow)}
                className={cn(
                  "min-h-11 min-w-14 rounded-full px-3 text-sm",
                  slot.on ? "glass-binding" : "text-muted",
                )}
              >
                {weekdayInitial(dow)}
              </button>
              <input
                className={cn(fieldClass, "w-auto min-w-28 flex-1", !slot.on && "opacity-45")}
                type="time"
                aria-label={`${weekdayInitial(dow)} start`}
                disabled={!slot.on}
                value={`${pad(slot.hour)}:${pad(slot.minute)}`}
                onChange={(event) => {
                  const [hour, minute] = event.target.value.split(":").map(Number);
                  if (Number.isNaN(hour) || Number.isNaN(minute)) return;
                  setDay(dow, { hour, minute });
                }}
              />
              <select
                className={cn(fieldClass, "w-auto min-w-24", !slot.on && "opacity-45")}
                aria-label={`${weekdayInitial(dow)} length`}
                disabled={!slot.on}
                value={slot.durationMin}
                onChange={(event) => setDay(dow, { durationMin: Number(event.target.value) })}
              >
                {LENGTHS.includes(slot.durationMin) ? null : (
                  <option value={slot.durationMin}>{slot.durationMin} min</option>
                )}
                {LENGTHS.map((minutes) => (
                  <option key={minutes} value={minutes}>
                    {minutes} min
                  </option>
                ))}
              </select>
            </li>
          ))}
        </ul>
      </div>

      <section className="glass mt-8 rounded-card px-4 py-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl">Phone reminder</h2>
            <p className="mt-1 text-sm text-muted">
              {permission === "granted" && schedule.notify
                ? "On. The note names the course and the paper."
                : "Off until you allow it."}
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={schedule.notify}
            onClick={() => void enable(!schedule.notify)}
            className={cn(
              "relative h-8 w-14 shrink-0 rounded-full",
              schedule.notify ? "glass-bell" : "bg-line",
            )}
          >
            <span
              className={cn(
                "absolute top-1 size-6 rounded-full bg-card transition-transform duration-150",
                schedule.notify ? "translate-x-7" : "translate-x-1",
              )}
            />
          </button>
        </div>
        <p className="mt-3 text-pretty text-sm text-muted">
          {installed
            ? "This phone has Chapter Bell on the Home Screen, which is what iOS requires before it will show reminders."
            : "On iPhone, add Chapter Bell to the Home Screen first — Safari only delivers reminders from an installed app. On Android, allow notifications in Chrome. The bell fires while the app is open or still in the background around your hour. If the phone has fully closed it, open Chapter Bell and the sitting is waiting."}
        </p>
        <div className="mt-4 flex flex-col gap-2">
          <Button tone="line" onClick={() => void testBell()}>
            Send a test
          </Button>
          {installEvent && !installed ? (
            <Button
              onClick={() => {
                void installEvent.prompt().then(async () => {
                  const choice = await installEvent.userChoice;
                  if (choice.outcome === "accepted") setInstalled(true);
                  setInstallEvent(null);
                });
              }}
            >
              Add to Home Screen
            </Button>
          ) : null}
        </div>
        {note ? <p className="mt-3 text-sm text-ink">{note}</p> : null}
      </section>
    </div>
  );
}
