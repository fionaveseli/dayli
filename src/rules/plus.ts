import type { Chapter } from '../data/types';
import { chapterStatus, daysBetween } from './chapters';

/**
 * Dayli Plus: what the free plan keeps, what Plus adds, and whether a feature is open.
 * The lists and price follow the prototype's Settings → Subscription until task 34 settles them.
 */
export type PlusFeature = 'voice' | 'csvImport' | 'chapters' | 'spreading' | 'calendarSync';

export const FREE_LIST = ['Today, calendar and tasks', 'One active chapter', 'Type your routine'];

export const PLUS_LIST = [
  'Voice notes and CSV import',
  'Unlimited chapters and history',
  'Smart spreading across the week',
  'Calendar sync',
];

export const PLUS_PRICE = { label: '€4.99', per: 'month', trialDays: 14 };

/** What the store tells us about the subscription. `expires` is a local date key (YYYY-MM-DD). */
export type Entitlement = {
  active: boolean;
  /** Still in the free trial. */
  trial?: boolean;
  expires?: string | null;
};

export const FREE: Entitlement = { active: false };

/** Plus is on while the entitlement is active and, when it has an end date, today is not past it. */
export function hasPlus(e: Entitlement, today: string): boolean {
  return e.active && (!e.expires || e.expires >= today);
}

/** Whole days of trial left, or null when not on a trial. */
export function trialDaysLeft(e: Entitlement, today: string): number | null {
  if (!e.trial || !e.expires || !hasPlus(e, today)) return null;
  return Math.max(0, daysBetween(today, e.expires));
}

/** The line under the plan cards: where the subscription stands. */
export function subscriptionLine(e: Entitlement, today: string): string {
  if (!hasPlus(e, today)) return 'Your current plan: Dayli Free';
  const left = trialDaysLeft(e, today);
  if (left != null) return left === 0 ? 'Plus trial ends today' : `Plus trial: ${left} days left`;
  return 'You have Dayli Plus';
}

/**
 * Whether a feature is open. Free keeps the daily core and one chapter running now or coming up;
 * past chapters stay readable, they just don't count.
 */
export function canUse(
  f: PlusFeature,
  ctx: { plus: boolean; chapters?: Pick<Chapter, 'start' | 'end'>[]; today: string },
): boolean {
  if (ctx.plus) return true;
  if (f === 'chapters') {
    const open = (ctx.chapters ?? []).filter((c) => chapterStatus(c, ctx.today) !== 'past');
    return open.length < 1;
  }
  return false;
}

/** Why a feature asks for Plus, in the app's voice. */
export const LOCKED_COPY: Record<PlusFeature, string> = {
  voice: 'Voice notes come with Dayli Plus.',
  csvImport: 'CSV import comes with Dayli Plus.',
  chapters: 'Free keeps one active chapter. Plus lets you run as many as you like.',
  spreading: 'Smart spreading across the week comes with Dayli Plus.',
  calendarSync: 'Calendar sync comes with Dayli Plus.',
};
