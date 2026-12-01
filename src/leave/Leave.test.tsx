import { render, waitFor } from '@testing-library/react-native';

import { SAMPLE_PLAN } from '../data/sample';
import { PlanProvider } from '../store';
import { ThemeProvider } from '../theme';
import { leavePayload } from './payload';
import { LeaveScreen } from './LeaveScreen';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

/** Monday of the week the sample plan is placed in, at `h`:`m`. */
const monday = (h: number, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  d.setHours(h, m, 0, 0);
  return d;
};

describe('leavePayload', () => {
  it('times the countdown in epoch ms with colours for both themes', () => {
    const now = new Date(2026, 9, 26, 15, 30);
    const p = leavePayload(SAMPLE_PLAN, now)!;
    expect(p.id).toBe('m1:2026-10-26');
    expect(p.leaveAt).toBe(new Date(2026, 9, 26, 16, 0).getTime());
    expect(p.showFrom).toBe(new Date(2026, 9, 26, 14, 0).getTime());
    expect(p.endAt).toBe(new Date(2026, 9, 26, 17, 0).getTime());
    expect(p.soonTitle).toBe('Leave at 16:00');
    expect(p.colors.light.paper).toBe('#FAF7F4');
    expect(p.colors.dark.paper).toBe('#17181C');
  });

  it('is null outside the window, so any countdown ends', () => {
    expect(leavePayload(SAMPLE_PLAN, new Date(2026, 9, 26, 10, 0))).toBeNull();
    expect(leavePayload(SAMPLE_PLAN, new Date(2026, 9, 27, 15, 30))).toBeNull();
  });
});

describe('LeaveScreen', () => {
  it('shows the live countdown', async () => {
    const { getByText, getAllByText } = await render(
      <ThemeProvider scheme="light">
        <PlanProvider>
          <LeaveScreen now={monday(15, 35)} />
        </PlanProvider>
      </ThemeProvider>,
    );
    await waitFor(() => getByText('Lock screen alert'));
    expect(getByText('Right now')).toBeTruthy();
    expect(getByText('Leave in 25 min')).toBeTruthy();
    expect(getAllByText('Time to leave').length).toBeGreaterThan(0);
    expect(getByText(/In Expo Go this is a preview/)).toBeTruthy();
  });

  it('shows an example before the window opens', async () => {
    const { getByText } = await render(
      <ThemeProvider scheme="light">
        <PlanProvider>
          <LeaveScreen now={monday(9)} />
        </PlanProvider>
      </ThemeProvider>,
    );
    await waitFor(() => getByText('Lock screen alert'));
    expect(getByText('Monday, 25 min before you leave')).toBeTruthy();
    expect(getByText('Leave in 25 min')).toBeTruthy();
  });
});
