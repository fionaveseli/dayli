import type { SupabaseClient } from '@supabase/supabase-js';

import type { Share, ShareDay, SharedWithMe } from '../rules';
import { makeCode } from '../rules';

type Row = Record<string, unknown>;

const shareOf = (r: Row): Share => ({
  id: r.id as string,
  reminderId: r.reminder_id as string,
  ownerName: (r.owner_name as string) ?? '',
  memberName: (r.member_name as string) ?? '',
  memberId: (r.member_id as string | null) ?? null,
  code: r.code as string,
  days: (r.days as Record<string, ShareDay>) ?? {},
});

/** Reminders I share with someone. */
export async function loadMine(client: SupabaseClient, userId: string): Promise<Share[]> {
  const { data, error } = await client.from('reminder_shares').select('*').eq('owner_id', userId);
  if (error) throw error;
  return (data ?? []).map(shareOf);
}

/** Reminders someone shares with me. */
export async function loadWithMe(client: SupabaseClient): Promise<SharedWithMe[]> {
  const { data, error } = await client.rpc('reminders_shared_with_me');
  if (error) throw error;
  return ((data ?? []) as Row[]).map((r) => ({
    ...shareOf(r),
    title: r.title as string,
    cat: r.cat as SharedWithMe['cat'],
    weekdays: (r.weekdays as number[]) ?? [],
    time: r.time_min as number,
    lead: r.lead as number,
    leave: r.leave as boolean,
    note: (r.note as string) ?? '',
    startsOn: r.starts_on as string,
    endsOn: (r.ends_on as string | null) ?? null,
  }));
}

/** Why an invite could not be made, in words for the screen. */
export class ShareError extends Error {}

/** Make an invite for one of my reminders. A taken code is tried again with a new one. */
export async function invite(
  client: SupabaseClient,
  reminderId: string,
  ownerName: string,
): Promise<Share> {
  for (let i = 0; i < 3; i++) {
    const { data, error } = await client
      .from('reminder_shares')
      .insert({ reminder_id: reminderId, owner_name: ownerName.trim(), code: makeCode() })
      .select()
      .single();
    if (!error) return shareOf(data as Row);
    // 23505: the code (or this reminder) is already shared; 23503: the reminder isn't saved yet.
    if (error.code === '23503')
      throw new ShareError('Saving this reminder to your account first. Try again in a moment.');
    if (error.code !== '23505' || /reminder_id/.test(error.message)) throw error;
  }
  throw new ShareError('Couldn’t make a code. Try again.');
}

/** Join with a code. Null when the code is wrong or someone already used it. */
export async function join(client: SupabaseClient, code: string, name: string) {
  const { data, error } = await client.rpc('join_reminder_share', {
    p_code: code,
    p_name: name.trim(),
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

/** "I'll do it" or tick off one day. Returns the share's days afterwards. */
export async function setDay(
  client: SupabaseClient,
  shareId: string,
  date: string,
  change: { taken?: boolean; done?: boolean },
): Promise<Record<string, ShareDay> | null> {
  const { data, error } = await client.rpc('set_reminder_share_day', {
    p_share: shareId,
    p_date: date,
    p_taken: change.taken ?? null,
    p_done: change.done ?? null,
  });
  if (error) throw error;
  return (data as Record<string, ShareDay> | null) ?? null;
}

/** Stop sharing (owner) or leave (member). */
export async function end(client: SupabaseClient, shareId: string) {
  const { error } = await client.from('reminder_shares').delete().eq('id', shareId);
  if (error) throw error;
}
