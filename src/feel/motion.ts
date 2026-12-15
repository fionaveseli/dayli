import { useEffect, useState } from 'react';
import { AccessibilityInfo, LayoutAnimation } from 'react-native';

let reduced = false;
AccessibilityInfo.isReduceMotionEnabled?.()
  .then((v) => {
    reduced = v;
  })
  .catch(() => {});
AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v: boolean) => {
  reduced = v;
});

/** Whether the phone asks for less motion, read once and kept current. */
export const reduceMotion = () => reduced;

/** The same, as a hook, so a screen re-renders when the setting changes. */
export function useReducedMotion() {
  const [on, setOn] = useState(reduced);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.()
      .then((v) => live && setOn(v))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener?.('reduceMotionChanged', setOn);
    return () => {
      live = false;
      sub?.remove();
    };
  }, []);
  return on;
}

/** Let the next layout change ease into place (a ticked task moving to Done), unless motion is reduced. */
export function easeNextLayout() {
  if (reduced) return;
  LayoutAnimation.configureNext(LayoutAnimation.create(220, 'easeInEaseOut', 'opacity'));
}
