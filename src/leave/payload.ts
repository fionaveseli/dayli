import { dateKey } from '../rules/autopilot';
import { leaveCountdown } from '../rules/leave';
import type { PlanData } from '../data/types';
import { dark, light, toneColors } from '../theme/colors';

/**
 * What the native side needs to start or update the lock screen countdown. Times are epoch ms, so
 * the countdown runs by itself (a timer text on iPhone, a chronometer on Android) without the app.
 */
export type LeavePayload = {
  version: 1;
  /** Stable for one reminder on one day: the same id updates, a new id replaces. */
  id: string;
  title: string;
  sub: string;
  soonTitle: string;
  nowTitle: string;
  showFrom: number;
  leaveAt: number;
  endAt: number;
  theme: 'system' | 'light' | 'dark';
  colors: {
    light: { bg: string; ink: string; paper: string; text: string };
    dark: { bg: string; ink: string; paper: string; text: string };
  };
};

/** The countdown to show now, or null to end any that is showing. */
export function leavePayload(plan: PlanData, now: Date): LeavePayload | null {
  const day = (now.getDay() + 6) % 7;
  const c = leaveCountdown(plan, day, now.getHours() * 60 + now.getMinutes());
  if (!c) return null;
  const at = (m: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, m).getTime();
  const tone = (p: typeof light) => ({ ...toneColors(p, c.tone), paper: p.paper, text: p.ink });
  return {
    version: 1,
    id: `${c.reminderId}:${dateKey(now)}`,
    title: c.title,
    sub: c.sub,
    soonTitle: c.soonTitle,
    nowTitle: c.nowTitle,
    showFrom: at(c.showFrom),
    leaveAt: at(c.leaveAt),
    endAt: at(c.endAt),
    theme: plan.settings.theme,
    colors: { light: tone(light), dark: tone(dark) },
  };
}
