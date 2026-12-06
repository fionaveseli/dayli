import { useEffect } from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { EditorProvider, useEditor } from '../editor';
import { PlanProvider, usePlan } from '../store';
import { ThemeProvider } from '../theme';
import { CalendarSyncProvider } from './CalendarSync';
import { CalendarsScreen } from './CalendarsScreen';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const today = new Date();
const at = (h: number) => new Date(today.getFullYear(), today.getMonth(), today.getDate(), h);
const mockEvents = [
  {
    id: 'ev1',
    calendarId: 'g1',
    title: 'Call with Sam',
    location: '',
    startDate: at(13),
    endDate: at(14),
    allDay: false,
    availability: 'busy',
    status: 'confirmed',
  },
];
const mockGetEvents = jest.fn(async (ids: string[]) =>
  mockEvents.filter((e) => ids.includes(e.calendarId)),
);
jest.mock('expo-calendar/legacy', () => ({
  EntityTypes: { EVENT: 'event' },
  requestCalendarPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getCalendarPermissionsAsync: jest.fn(async () => ({ granted: true, canAskAgain: true })),
  getCalendarsAsync: jest.fn(async () => [
    { id: 'g1', title: 'Personal', color: '#5B8DEF', source: { name: 'me@gmail.com' } },
  ]),
  getEventsAsync: (ids: string[]) => mockGetEvents(ids),
}));

const seen: { plan?: ReturnType<typeof usePlan>; open?: ReturnType<typeof useEditor> } = {};
function Spy() {
  const plan = usePlan();
  const editor = useEditor();
  useEffect(() => {
    seen.plan = plan;
    seen.open = editor;
  });
  return null;
}

const renderScreen = () =>
  render(
    <ThemeProvider scheme="light">
      <CalendarSyncProvider>
        <PlanProvider>
          <EditorProvider>
            <Spy />
            <CalendarsScreen />
          </EditorProvider>
        </PlanProvider>
      </CalendarSyncProvider>
    </ThemeProvider>,
  );

const synced = () => seen.plan!.fixed.find((f) => f.title === 'Call with Sam');

describe('CalendarsScreen', () => {
  it('reads the phone’s calendars into the plan without saving them', async () => {
    const { getByLabelText, findByText } = await renderScreen();
    expect(synced()).toBeUndefined();
    await fireEvent.press(getByLabelText('Read my calendars'));
    await findByText('Personal');
    await findByText('me@gmail.com');
    await waitFor(() => expect(synced()).toBeDefined());
    expect(synced()).toMatchObject({ start: 780, end: 840, from: 'Personal' });
    expect(seen.plan!.dated.fixed.some((f) => f.title === 'Call with Sam')).toBe(false);

    // Changing the plan keeps the event out of what is saved.
    await act(async () => seen.plan!.setFixed((fs) => fs.map((f) => ({ ...f, where: 'x' }))));
    expect(seen.plan!.dated.fixed.some((f) => f.title === 'Call with Sam')).toBe(false);
    expect(synced()!.where).toBe('');
  });

  it('shows a calendar event read-only in the editor', async () => {
    const { getByLabelText, findByText, queryByText } = await renderScreen();
    await fireEvent.press(getByLabelText('Read my calendars'));
    await waitFor(() => expect(synced()).toBeDefined());
    await act(async () => seen.open!.openEditor({ kind: 'fixed', id: synced()!.id }));
    await findByText(/From your Personal calendar/);
    expect(queryByText('Delete')).toBeNull();
    expect(queryByText('Save')).toBeNull();
  });

  it('drops a calendar that is turned off', async () => {
    const { getByLabelText, findByText } = await renderScreen();
    await fireEvent.press(getByLabelText('Read my calendars'));
    await findByText('Personal');
    await waitFor(() => expect(synced()).toBeDefined());
    await fireEvent.press(getByLabelText('Personal'));
    await waitFor(() => expect(synced()).toBeUndefined());
  });
});
