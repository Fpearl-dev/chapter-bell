import { dayKey } from "./dates";

export type BellPermission = NotificationPermission | "unsupported";

export function bellPermission(): BellPermission {
  if (typeof Notification === "undefined") return "unsupported";
  return Notification.permission;
}

export async function requestBellPermission(): Promise<BellPermission> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted") return "granted";
  if (Notification.permission === "denied") return "denied";
  try {
    return await Notification.requestPermission();
  } catch {
    return "denied";
  }
}

export const MISSED_AFTER_MS = 15 * 60 * 1000;
export const NAG_EVERY_MS = 2 * 60 * 1000;

export async function showBell(
  body: string,
  opts?: { title?: string; missed?: boolean; silent?: boolean },
): Promise<void> {
  if (typeof Notification === "undefined") return;
  if (Notification.permission !== "granted") return;
  const title = opts?.title ?? "Chapter Bell";
  const options = {
    body,
    icon: "/__grok/icon-180.png",
    tag: opts?.missed ? `chapter-bell-missed-${dayKey()}` : `chapter-bell-${dayKey()}`,
    silent: opts?.silent ?? false,
    requireInteraction: Boolean(opts?.missed),
    renotify: Boolean(opts?.missed),
  } as NotificationOptions;
  try {
    const ready = navigator.serviceWorker?.getRegistration
      ? await navigator.serviceWorker.getRegistration()
      : undefined;
    if (ready) {
      await ready.showNotification(title, options);
      return;
    }
  } catch {
    // The page notification is the fallback.
  }
  try {
    new Notification(title, options);
  } catch {
    // Permission can flip between the check and the call.
  }
}

export function playChime(): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    master.connect(ctx.destination);
    for (const freq of [659.25, 987.77]) {
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + 0.7);
      osc.connect(master);
      osc.start(now);
      osc.stop(now + 1.15);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 1400);
  } catch {
    // Autoplay or a missing audio device should never surface as an error.
  }
}

export function playNag(): void {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const now = ctx.currentTime;
    for (let i = 0; i < 8; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(i % 2 === 0 ? 880 : 587, now + i * 0.32);
      const start = now + i * 0.32;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.22, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    }
    window.setTimeout(() => void ctx.close().catch(() => undefined), 3200);
  } catch {
    // Autoplay or a missing audio device should never surface as an error.
  }
}

export function tapBuzz(): void {
  try {
    navigator.vibrate?.([28, 50, 28]);
  } catch {
    // Vibration is optional.
  }
}

export function nagBuzz(): void {
  try {
    navigator.vibrate?.([240, 80, 240, 80, 240, 80, 480]);
  } catch {
    // Vibration is optional.
  }
}

const RANG_KEY = "chapter-bell-rang";

export function alreadyRangToday(date = dayKey()): boolean {
  try {
    return localStorage.getItem(RANG_KEY) === date;
  } catch {
    return false;
  }
}

export function markRangToday(date = dayKey()): void {
  try {
    localStorage.setItem(RANG_KEY, date);
  } catch {
    // Ignore private-mode storage failures.
  }
}

const NAG_KEY = "chapter-bell-nag";

export function lastNagAt(): number {
  try {
    const value = Number(localStorage.getItem(NAG_KEY));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export function markNag(at = Date.now()): void {
  try {
    localStorage.setItem(NAG_KEY, String(at));
  } catch {
    // Ignore private-mode storage failures.
  }
}
