import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Chip, Segmented, Text, TimeField, Toggle } from '../components';
import {
  CATS,
  DAYS,
  MODES,
  PLACE_RADIUS,
  fmtD,
  fmtT,
  goalInfo,
  leadOf,
  tripLine,
  wantsTrip,
  whoLine,
  withLine,
} from '../rules';
import { useReducedMotion } from '../feel';
import { fonts, hit, radii, spacing, useTheme } from '../theme';
import type { Category } from '../data/types';
import { usePlan } from '../store';
import { track } from '../telemetry';
import { useShares } from '../share/ShareProvider';
import { placeAccess } from '../places/device';
import { locationAccess, refreshTravel } from '../travel';
import { here } from '../travel/device';
import { keyOf } from '../sync/dates';
import {
  blankForm,
  canSave,
  deleteTarget,
  formFor,
  saveForm,
  type EditorTarget,
  type Form,
  type Kind,
} from './form';

const KINDS: { value: Kind; label: string }[] = [
  { value: 'flex', label: 'Flexible' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'rem', label: 'Reminder' },
];
const HELP: Record<Kind, string> = {
  flex: 'Do it whenever there’s time. Dayli won’t pin it to a clock unless you do.',
  fixed: 'Has an exact time, like a class, a shift, or a booked session.',
  rem: 'A small thing you mustn’t forget. Dayli nudges you at the right moment.',
};
const DURATIONS = [15, 30, 45, 60, 90, 120];
const PLACE_WHEN = [
  { value: 'arrive' as const, label: 'When I get there' },
  { value: 'leave' as const, label: 'When I leave' },
];
const LEADS = [0, 10, 15, 30, 60];
const todayKey = () => keyOf(new Date());
const WHEN: { day: number | null; label: string }[] = [
  { day: 0, label: 'Today' },
  { day: 1, label: 'Tomorrow' },
  ...[2, 3, 4, 5, 6].map((d) => ({ day: d, label: DAYS[d] })),
  { day: null, label: 'Someday' },
];

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text variant="label" tone="ink2">
        {label}
      </Text>
      {children}
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

function Chips({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{children}</View>;
}

function Switch({
  title,
  sub,
  value,
  onChange,
}: {
  title: string;
  sub: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ flex: 1 }}>
        <Text variant="h3">{title}</Text>
        <Text variant="small" tone="muted">
          {sub}
        </Text>
      </View>
      <Toggle value={value} onChange={onChange} label={title} />
    </View>
  );
}

function DayPicker({ days, onChange }: { days: number[]; onChange: (d: number[]) => void }) {
  return (
    <Chips>
      {DAYS.map((n, d) => (
        <Chip
          key={n}
          label={n}
          on={days.includes(d)}
          onPress={() => onChange(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])}
        />
      ))}
    </Chips>
  );
}

function Input(props: React.ComponentProps<typeof TextInput>) {
  const { colors: c } = useTheme();
  return (
    <TextInput
      placeholderTextColor={c.faint}
      {...props}
      style={[
        {
          minHeight: hit,
          borderWidth: 1,
          borderColor: c.line2,
          borderRadius: radii.md,
          backgroundColor: c.card,
          paddingHorizontal: 14,
          paddingVertical: 10,
          color: c.ink,
          fontFamily: fonts.ui,
          fontSize: 15,
        },
        props.style,
      ]}
    />
  );
}

export function Editor({
  target,
  defaults,
  onClose,
}: {
  target: EditorTarget;
  defaults?: Partial<Form>;
  onClose: () => void;
}) {
  const plan = usePlan();
  const { colors: c } = useTheme();
  const insets = useSafeAreaInsets();
  const [f, setF] = useState<Form>(() =>
    target ? formFor(plan, target) : blankForm(plan, defaults),
  );
  const set = (p: Partial<Form>) => setF((o) => ({ ...o, ...p }));
  const [finding, setFinding] = useState<'idle' | 'busy' | 'denied' | 'failed'>('idle');
  const editing = !!target;
  const atPlace = f.kind === 'rem' && f.where === 'place';
  const placeOff = !plan.settings.placeOn;
  // Use the phone's position for the place, e.g. somewhere without an address.
  const useHere = async () => {
    setFinding('busy');
    try {
      if ((await locationAccess(true)) !== 'granted') return setFinding('denied');
      const p = await here();
      if (!p) return setFinding('failed');
      set({ placeAt: p, placePinned: true });
      setFinding('idle');
    } catch {
      setFinding('failed');
    }
  };
  const placeHint =
    finding === 'busy'
      ? 'Finding where you are…'
      : finding === 'denied'
        ? 'Dayli can’t see where you are. Allow location for Dayli in the phone’s Settings.'
        : finding === 'failed'
          ? 'Couldn’t find where you are. Try again outside, or type an address.'
          : f.placeAt && f.placePinned
            ? `Using where you were when you tapped. Dayli alerts you within about ${PLACE_RADIUS} m.`
            : f.placeAt
              ? `Dayli knows where this is and alerts you within about ${PLACE_RADIUS} m.`
              : 'Dayli looks the address up when you save. Somewhere without one? Go there and tap Use where I am.';
  // Events from the phone's calendar are shown, not edited: they change in the calendar app.
  const synced =
    target?.kind === 'fixed' ? plan.fixed.find((x) => x.id === target.id && x.from) : undefined;
  const saved = target?.kind === 'rem' ? plan.reminders.find((x) => x.id === target.id) : undefined;
  const shares = useShares();
  const share = saved ? shares.mine.find((s) => s.reminderId === saved.id) : undefined;
  const openShare = () => {
    if (!saved) return;
    onClose();
    router.push(`/share/${saved.id}`);
  };
  // The journey already worked out still counts if the places and mode are unchanged.
  const tripForm = { ...f, trip: saved?.trip };
  const travels = f.kind === 'rem' && wantsTrip(tripForm);
  const trip = travels ? tripLine(tripForm) : null;
  const at = f.time - (f.kind === 'rem' ? leadOf(tripForm) : f.lead);
  const linked = f.goal ? plan.goals.find((g) => g.id === f.goal) : undefined;
  const linkedInfo = linked ? goalInfo(linked, plan.milestones, plan.tasks) : undefined;
  const pickGoal = (id: string | null) => {
    const g = id ? plan.goals.find((x) => x.id === id) : undefined;
    // A goal brings its current milestone along, so the task moves it forward.
    set({
      goal: id,
      ms: g ? (goalInfo(g, plan.milestones, plan.tasks).next?.id ?? null) : null,
    });
  };

  const save = () => {
    plan.apply((p) => saveForm(p, target, f));
    if (!editing) track('item_added', { kind: f.kind, via: 'editor' });
    // The first place reminder turns them on, once the phone allows location all the time.
    if (atPlace && placeOff)
      placeAccess(true)
        .then((a) => a === 'always' && plan.setSettings({ placeOn: true }))
        .catch(() => {});
    // A journey from wherever the phone is needs location access; ask once, then work it out.
    if (travels && !f.from.trim())
      locationAccess(true)
        .then((a) => a === 'granted' && refreshTravel())
        .catch(() => {});
    onClose();
  };
  const remove = () => {
    if (target) plan.apply((p) => deleteTarget(p, target));
    onClose();
  };
  const still = useReducedMotion();
  const heading =
    f.kind === 'rem'
      ? editing
        ? 'Reminder'
        : 'New reminder'
      : f.kind === 'fixed'
        ? editing
          ? 'Fixed commitment'
          : 'New fixed commitment'
        : editing
          ? 'Edit task'
          : 'New task';

  return (
    <Modal visible transparent animationType={still ? 'fade' : 'slide'} onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, justifyContent: 'flex-end' }}
      >
        <Pressable
          accessibilityLabel="Close"
          onPress={onClose}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: c.scrim,
          }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '93%',
            backgroundColor: c.paper,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 20,
              paddingTop: 14,
            }}
          >
            <Text variant="title">{heading}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              style={{ width: hit, height: hit, alignItems: 'center', justifyContent: 'center' }}
            >
              <Ionicons name="close" size={22} color={c.ink} />
            </Pressable>
          </View>

          {synced ? (
            <View style={{ padding: 20, paddingBottom: Math.max(insets.bottom, 12) + 8, gap: 12 }}>
              <Text variant="h2">{synced.title}</Text>
              <Text tone="ink2">
                {fmtT(synced.start)}–{fmtT(synced.end)}
                {synced.where ? ` · ${synced.where}` : ''}
              </Text>
              <Text tone="muted">
                From your {synced.from} calendar. Dayli plans around it; change it in your calendar
                app.
              </Text>
              <Button label="Close" kind="secondary" block onPress={onClose} />
            </View>
          ) : (
            <>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ padding: 20, gap: 20 }}
              >
                <Input
                  value={f.title}
                  onChangeText={(title) => set({ title })}
                  placeholder={
                    f.kind === 'rem' ? 'What should I remind you about?' : 'What do you want to do?'
                  }
                  accessibilityLabel="Title"
                  autoFocus={!editing}
                  style={{ fontFamily: fonts.display, fontSize: 20 }}
                />

                <Field label="Type" hint={HELP[f.kind]}>
                  <Segmented
                    full
                    value={f.kind}
                    onChange={(kind) => set({ kind })}
                    options={KINDS}
                  />
                </Field>

                {f.kind === 'rem' ? (
                  <>
                    <Field
                      label="Days"
                      hint={
                        f.days.length > 1
                          ? 'Repeats every week on these days.'
                          : 'Pick more than one day to repeat it.'
                      }
                    >
                      <DayPicker days={f.days} onChange={(days) => set({ days })} />
                    </Field>
                    {saved && shares.on && (
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel={
                          share ? `${withLine(share, 'owner')}. Open sharing` : 'Share with someone'
                        }
                        onPress={openShare}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          minHeight: hit,
                          paddingVertical: 8,
                          paddingHorizontal: 14,
                          borderRadius: radii.md,
                          borderWidth: 1,
                          borderColor: c.line2,
                          backgroundColor: c.card,
                        }}
                      >
                        <Ionicons name="people-outline" size={18} color={c.ink2} />
                        <View style={{ flex: 1 }}>
                          <Text variant="h3">
                            {share ? withLine(share, 'owner') : 'Share with someone'}
                          </Text>
                          <Text variant="small" tone="muted">
                            {share?.memberId
                              ? whoLine(share, todayKey(), 'owner')
                              : share
                                ? 'Waiting for them to enter the code'
                                : 'Both see it and can say who’s doing it today'}
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={18} color={c.faint} />
                      </Pressable>
                    )}
                    <Field label="When">
                      <Segmented
                        full
                        value={f.where}
                        onChange={(where) => set({ where })}
                        options={[
                          { value: 'time', label: 'At a time' },
                          { value: 'place', label: 'At a place' },
                        ]}
                      />
                    </Field>
                    {atPlace ? (
                      <>
                        <Field label="Place" hint={placeHint}>
                          <Input
                            accessibilityLabel="Place"
                            value={f.place}
                            onChangeText={(place) =>
                              // A looked-up position belongs to the old name; one picked on the spot stays.
                              set(f.placePinned ? { place } : { place, placeAt: null })
                            }
                            placeholder="The office, or an address"
                          />
                          <Button
                            label="Use where I am"
                            kind="secondary"
                            disabled={finding === 'busy'}
                            onPress={useHere}
                          />
                        </Field>
                        <Field
                          label="Remind me"
                          hint={
                            placeOff
                              ? 'Place reminders are off. Saving turns them on and asks to use your location, also when Dayli is closed.'
                              : 'Once a day at most, on the days you picked.'
                          }
                        >
                          <Segmented
                            full
                            value={f.placeOn}
                            onChange={(placeOn) => set({ placeOn })}
                            options={PLACE_WHEN}
                          />
                        </Field>
                      </>
                    ) : (
                      <>
                        <Field label="Happens at">
                          <TimeField
                            label="Happens at"
                            value={f.time}
                            onChange={(time) => set({ time })}
                          />
                        </Field>
                        <Field
                          label="Remind me"
                          hint={
                            !travels
                              ? `You’ll get it at ${fmtT(at)}.`
                              : trip
                                ? `The journey takes ${trip}, so you’ll get it at ${fmtT(at)}.`
                                : `Until Dayli knows the journey, you’ll get it at ${fmtT(at)}.`
                          }
                        >
                          <Chips>
                            {LEADS.map((m) => (
                              <Chip
                                key={m}
                                label={m ? `${fmtD(m)} before` : 'At the time'}
                                on={f.lead === m}
                                onPress={() => set({ lead: m })}
                              />
                            ))}
                          </Chips>
                        </Field>
                        <Switch
                          title="I need to leave for this"
                          sub={
                            f.leave
                              ? `The alert says “time to leave” at ${fmtT(at)}.`
                              : 'Turns it into a time-to-leave alert'
                          }
                          value={f.leave}
                          onChange={(leave) => set({ leave })}
                        />
                        {f.leave && (
                          <Field
                            label="Going to"
                            hint={
                              !travels
                                ? 'Add a place or address and the alert uses the real journey time.'
                                : trip
                                  ? 'Dayli checks the journey again on the day.'
                                  : 'Dayli works out the journey when you save.'
                            }
                          >
                            <Input
                              accessibilityLabel="Going to"
                              value={f.to}
                              onChangeText={(to) => set({ to })}
                              placeholder="School, or an address"
                            />
                          </Field>
                        )}
                        {travels && (
                          <>
                            <Field
                              label="Leaving from"
                              hint={
                                f.from.trim()
                                  ? undefined
                                  : 'Empty means wherever your phone is. Dayli asks to use your location.'
                              }
                            >
                              <Input
                                accessibilityLabel="Leaving from"
                                value={f.from}
                                onChangeText={(from) => set({ from })}
                                placeholder="Where I am"
                              />
                            </Field>
                            <Field label="Getting there">
                              <Chips>
                                {MODES.map((m) => (
                                  <Chip
                                    key={m.value}
                                    label={m.label}
                                    on={f.mode === m.value}
                                    onPress={() => set({ mode: m.value })}
                                  />
                                ))}
                              </Chips>
                            </Field>
                          </>
                        )}
                        <Switch
                          title="Keep reminding until I tick it off"
                          sub="Again every 10 minutes"
                          value={f.nag}
                          onChange={(nag) => set({ nag })}
                        />
                      </>
                    )}
                    <Field label="Where or notes">
                      <Input
                        value={f.notes}
                        onChangeText={(notes) => set({ notes })}
                        placeholder="School is 20 min from the office"
                        multiline
                      />
                    </Field>
                  </>
                ) : (
                  <>
                    <Field label="Category">
                      <Chips>
                        {(Object.keys(CATS) as Category[]).map((k) => (
                          <Chip
                            key={k}
                            label={CATS[k].label}
                            tone={CATS[k].tone}
                            on={f.cat === k}
                            onPress={() => set({ cat: k })}
                          />
                        ))}
                      </Chips>
                    </Field>
                    {f.kind === 'flex' ? (
                      <>
                        <Field label="Estimated duration">
                          <Chips>
                            {DURATIONS.map((m) => (
                              <Chip
                                key={m}
                                label={fmtD(m)}
                                on={f.dur === m}
                                onPress={() => set({ dur: m })}
                              />
                            ))}
                          </Chips>
                        </Field>
                        <Field label="When">
                          <Chips>
                            {WHEN.map((w) => (
                              <Chip
                                key={w.label}
                                label={w.label}
                                on={f.day === w.day}
                                onPress={() => set({ day: w.day })}
                              />
                            ))}
                          </Chips>
                        </Field>
                        <Switch
                          title="Repeat every week"
                          sub="Keeps it in your weekly rhythm"
                          value={f.repeat}
                          onChange={(repeat) => set({ repeat })}
                        />
                      </>
                    ) : (
                      <>
                        <Field
                          label="Days"
                          hint={
                            f.days.length > 1
                              ? 'Repeats every week on these days.'
                              : 'Pick more than one day to repeat it.'
                          }
                        >
                          <DayPicker days={f.days} onChange={(days) => set({ days })} />
                        </Field>
                        <View style={{ flexDirection: 'row', gap: spacing.lg, flexWrap: 'wrap' }}>
                          <Field label="Starts">
                            <TimeField
                              label="Starts"
                              value={f.start}
                              onChange={(start) => set({ start })}
                            />
                          </Field>
                          <Field label="Ends">
                            <TimeField
                              label="Ends"
                              value={f.end}
                              onChange={(end) => set({ end })}
                            />
                          </Field>
                        </View>
                      </>
                    )}
                    <Field label={f.kind === 'fixed' ? 'Where or notes' : 'Notes'}>
                      <Input
                        value={f.notes}
                        onChangeText={(notes) => set({ notes })}
                        placeholder={
                          f.kind === 'fixed'
                            ? 'Room 204, Studio Flow…'
                            : 'Anything that helps future you'
                        }
                        multiline
                      />
                    </Field>
                    {f.kind === 'flex' && plan.goals.length > 0 && (
                      <Field
                        label="Related goal"
                        hint={
                          linkedInfo && f.ms
                            ? 'Ticking this off moves the milestone forward.'
                            : undefined
                        }
                      >
                        <Chips>
                          <Chip label="None" on={!f.goal} onPress={() => pickGoal(null)} />
                          {plan.goals.map((g) => (
                            <Chip
                              key={g.id}
                              label={g.short || g.title}
                              tone={CATS[g.cat].tone}
                              on={f.goal === g.id}
                              onPress={() => pickGoal(g.id)}
                            />
                          ))}
                        </Chips>
                        {linkedInfo && linkedInfo.milestones.length > 0 && (
                          <Chips>
                            {linkedInfo.milestones.map((m) => (
                              <Chip
                                key={m.id}
                                label={m.title}
                                on={f.ms === m.id}
                                onPress={() => set({ ms: m.id })}
                              />
                            ))}
                          </Chips>
                        )}
                      </Field>
                    )}
                    {f.kind === 'flex' && (
                      <Field label="Priority">
                        <Segmented
                          full
                          value={String(f.pri)}
                          onChange={(v) => set({ pri: Number(v) })}
                          options={[
                            { value: '1', label: 'Low' },
                            { value: '2', label: 'Normal' },
                            { value: '3', label: 'High' },
                          ]}
                        />
                      </Field>
                    )}
                  </>
                )}
              </ScrollView>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 10,
                  paddingHorizontal: 20,
                  paddingTop: 12,
                  paddingBottom: Math.max(insets.bottom, 12),
                  borderTopWidth: 1,
                  borderTopColor: c.line,
                }}
              >
                {editing && <Button label="Delete" kind="danger" onPress={remove} />}
                <View style={{ flex: 1 }} />
                <Button label="Cancel" kind="ghost" onPress={onClose} />
                <Button
                  label={editing ? 'Save' : f.kind === 'rem' ? 'Set reminder' : 'Add task'}
                  disabled={!canSave(f)}
                  onPress={save}
                />
              </View>
            </>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
