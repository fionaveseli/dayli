import * as Haptics from 'expo-haptics';

/** Haptics are a nicety: a phone without them (or a simulator) just stays quiet. */
function quiet(f: () => Promise<void> | undefined) {
  try {
    void Promise.resolve(f()).catch(() => {});
  } catch {
    // no haptics here
  }
}

/** A light tap: switching a toggle, a tab or a chip. */
export const tick = () => quiet(() => Haptics.selectionAsync());

/** Something finished: a task or reminder ticked off. */
export const done = () =>
  quiet(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));

/** A firmer press: approving a plan, saving. */
export const press = () => quiet(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light));
