import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { EditorProvider } from '../editor';
import { asReminder, type Share, type SharedWithMe } from '../rules';
import { PlanProvider } from '../store';
import { addKey, keyOf, mondayKey } from '../sync/dates';
import { ThemeProvider } from '../theme';
import { TodayChecklist } from '../today/TodayChecklist';
import { ShareContext, type ShareValue } from './ShareProvider';
import { SharedScreen } from './SharedScreen';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  router: { push: jest.fn() },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const now = new Date();
const date = keyOf(now);
const day = (now.getDay() + 6) % 7;

const pickup: SharedWithMe = {
  id: 's1',
  reminderId: 'r1',
  ownerName: 'Ana',
  memberName: 'Sam',
  memberId: 'u2',
  code: 'ABC234',
  days: { [date]: { taken: 'owner' } },
  title: 'School pickup',
  cat: 'personal',
  weekdays: [day],
  time: 23 * 60 + 59,
  lead: 0,
  leave: false,
  note: '',
  startsOn: addKey(date, -7),
  endsOn: null,
};

const value = (over: Partial<ShareValue> = {}): ShareValue => {
  const dates = Array.from({ length: 7 }, (_, i) => addKey(mondayKey(now), i));
  return {
    on: true,
    mine: [] as Share[],
    withMe: [pickup],
    sharedReminders: (quiet) => [asReminder(pickup, dates, quiet)],
    myName: 'Sam',
    refresh: jest.fn(async () => {}),
    invite: jest.fn(async () => null),
    join: jest.fn(async () => null),
    take: jest.fn(async () => {}),
    tick: jest.fn(async () => {}),
    end: jest.fn(async () => {}),
    ...over,
  };
};

const wrap = (v: ShareValue, ui: React.ReactElement) =>
  render(
    <ThemeProvider scheme="light">
      <PlanProvider>
        <ShareContext.Provider value={v}>
          <EditorProvider>{ui}</EditorProvider>
        </ShareContext.Provider>
      </PlanProvider>
    </ThemeProvider>,
  );

describe('shared reminders', () => {
  it('asks to sign in first', async () => {
    const s = await wrap(value({ on: false, withMe: [] }), <SharedScreen />);
    expect(s.getByText('Sign in to share')).toBeTruthy();
  });

  it('joins with a code typed loosely', async () => {
    const v = value({ withMe: [] });
    const s = await wrap(v, <SharedScreen />);
    await fireEvent.changeText(s.getByLabelText('Code'), 'abc-234');
    await fireEvent.press(s.getByText('Join'));
    await waitFor(() => expect(v.join).toHaveBeenCalledWith('ABC234', 'Sam'));
  });

  it('shows who is doing it today and lets you take it', async () => {
    const v = value();
    const s = await wrap(v, <SharedScreen />);
    expect(s.getByText('Today: Ana is doing it today')).toBeTruthy();
    await fireEvent.press(s.getByText('I’ll do it today'));
    expect(v.take).toHaveBeenCalledWith('s1', true);
  });

  it('puts a reminder shared with me under Don’t forget, ticked for both', async () => {
    const v = value();
    const s = await wrap(v, <TodayChecklist now={now} />);
    await waitFor(() => expect(s.getByText('School pickup')).toBeTruthy());
    expect(s.getByText(/From Ana · Ana is doing it today/)).toBeTruthy();
    await fireEvent.press(s.getByLabelText('Done: School pickup'));
    expect(v.tick).toHaveBeenCalledWith('s1', true, date);
  });
});
