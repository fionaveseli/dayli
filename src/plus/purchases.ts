import { FREE, type Entitlement } from '../rules';

/**
 * Where purchases happen. Today nothing is connected: everyone is on the free plan and buying
 * reports that it isn't available yet. Once RevenueCat is approved and set up (see task 35),
 * this file is the only place that talks to it.
 */
export const purchasesAvailable = false;

export async function getEntitlement(): Promise<Entitlement> {
  return FREE;
}

export type BuyResult = { ok: true; entitlement: Entitlement } | { ok: false; reason: string };

export async function startPlus(): Promise<BuyResult> {
  return { ok: false, reason: 'Dayli Plus isn’t on sale yet. Everything stays open until it is.' };
}

export async function restorePurchases(): Promise<BuyResult> {
  return { ok: false, reason: 'No purchases to restore yet.' };
}
