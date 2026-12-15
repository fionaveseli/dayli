import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { EditorProvider } from '../editor';
import { PlanProvider } from '../store';
import { ThemeProvider } from '../theme';
import { TodayChecklist } from './TodayChecklist';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

// Monday 26 October 2026, 09:17: the sample plan's day.
const MONDAY = new Date(2026, 9, 26, 9, 17);

const renderToday = () =>
  render(
    <ThemeProvider scheme="light">
      <PlanProvider>
        <EditorProvider>
          <TodayChecklist now={MONDAY} />
        </EditorProvider>
      </PlanProvider>
    </ThemeProvider>,
  );

describe('TodayChecklist', () => {
  it('shows the greeting, fixed blocks and flexible tasks', async () => {
    const { getByText } = await renderToday();
    await fireEvent.press(getByText('Checklist'));
    await waitFor(() => expect(getByText('Set in stone')).toBeTruthy());
    expect(getByText('Good morning')).toBeTruthy();
    expect(getByText(/Monday 26 October/)).toBeTruthy();
    expect(getByText('Set in stone')).toBeTruthy();
    expect(getByText('Improve watercolor canvas')).toBeTruthy();
    expect(getByText('Done today')).toBeTruthy();
  });

  it('lists a place reminder under Don’t forget, without a clock', async () => {
    const { getByLabelText, getByText } = await renderToday();
    const input = getByLabelText('Add something, or "remind me at 4 to…"');
    await fireEvent.changeText(input, 'remind me when I leave the office to call mum');
    await fireEvent(input, 'submitEditing');
    await waitFor(() => expect(getByText('Call mum')).toBeTruthy());
    expect(
      getByText('When you leave the office · Dayli is still looking for this place'),
    ).toBeTruthy();
    expect(getByLabelText(/, at a place,/)).toBeTruthy();
  });

  it('moves a task to Done today when ticked', async () => {
    const { getByLabelText, getByText } = await renderToday();
    await fireEvent.press(getByText('Checklist'));
    await fireEvent.press(getByLabelText('Complete Improve watercolor canvas'));
    await waitFor(() => expect(getByText('2')).toBeTruthy());
  });

  it('opens on the visual day with the now line, then switches to the checklist', async () => {
    const { getByTestId, getByText, queryByText, queryByTestId } = await renderToday();
    expect(getByTestId('timeline')).toBeTruthy();
    expect(getByTestId('now-line')).toBeTruthy();
    expect(getByText('Your day')).toBeTruthy();
    expect(queryByText('Set in stone')).toBeNull();
    await fireEvent.press(getByText('Checklist'));
    expect(getByText('Set in stone')).toBeTruthy();
    expect(queryByTestId('timeline')).toBeNull();
    await fireEvent.press(getByText('Visual day'));
    expect(getByTestId('timeline')).toBeTruthy();
  });

  it('shows fixed blocks, placed tasks and open time on the timeline', async () => {
    const { getAllByLabelText } = await renderToday();
    expect(getAllByLabelText(/^Open time/).length).toBeGreaterThan(0);
  });
});

describe('editor from Today', () => {
  it('opens a task in the editor and saves a new title', async () => {
    const { getByLabelText, getByText, findByText, queryByText } = await renderToday();
    await fireEvent.press(getByText('Checklist'));
    await fireEvent.press(getByLabelText(/^Edit Improve watercolor canvas,/));
    expect(await findByText('Edit task')).toBeTruthy();
    await fireEvent.changeText(getByLabelText('Title'), 'Finish watercolor canvas');
    await fireEvent.press(getByText('Save'));
    await waitFor(() => expect(queryByText('Edit task')).toBeNull());
    expect(getByText('Finish watercolor canvas')).toBeTruthy();
  });

  it('deletes a task', async () => {
    const { getByLabelText, getByText, findByText, queryByText } = await renderToday();
    await fireEvent.press(getByText('Checklist'));
    await fireEvent.press(getByLabelText(/^Edit Improve watercolor canvas,/));
    await findByText('Edit task');
    await fireEvent.press(getByText('Delete'));
    await waitFor(() => expect(queryByText('Improve watercolor canvas')).toBeNull());
  });
});

describe('TodayChecklist morning plan', () => {
  it('shows the plan to approve, then the approved line', async () => {
    const { getByText, queryByText } = await renderToday();
    expect(getByText('Your plan for today')).toBeTruthy();
    await fireEvent.press(getByText('Looks good'));
    await waitFor(() => expect(getByText(/Today's plan approved at 09:17/)).toBeTruthy());
    expect(queryByText('Your plan for today')).toBeNull();
    await fireEvent.press(getByText('Review'));
    await waitFor(() => expect(getByText('Your plan for today')).toBeTruthy());
  });
});

describe('TodayChecklist nudge', () => {
  const renderAt = (now: Date) =>
    render(
      <ThemeProvider scheme="light">
        <PlanProvider>
          <EditorProvider>
            <TodayChecklist now={now} />
          </EditorProvider>
        </PlanProvider>
      </ThemeProvider>,
    );

  it('offers a task that fits the free time now and places it', async () => {
    const { getByText, queryByText } = await renderAt(new Date(2026, 9, 26, 7, 0));
    await waitFor(() => expect(getByText('You have 2h free now')).toBeTruthy());
    const line = 'Build portfolio homepage fits (2h). Free until 09:00.';
    expect(getByText(line)).toBeTruthy();
    await fireEvent.press(getByText('Start it now'));
    await waitFor(() => expect(queryByText(line)).toBeNull());
  });

  it('stays quiet during fixed time', async () => {
    const { queryByText, getByText } = await renderToday();
    await waitFor(() => expect(getByText('Good morning')).toBeTruthy());
    expect(queryByText(/free now$/)).toBeNull();
  });
});

describe('TodayChecklist stuck task', () => {
  const ask =
    'Build portfolio homepage has moved forward 3 times without getting done. It needs 2h.';

  it('asks whether a task that keeps rolling still matters, and keeps it', async () => {
    const { getByText, queryByText } = await renderToday();
    await waitFor(() => expect(getByText('Does this still matter?')).toBeTruthy());
    expect(getByText(ask)).toBeTruthy();
    await fireEvent.press(getByText('Keep it today'));
    await waitFor(() => expect(queryByText(ask)).toBeNull());
    await fireEvent.press(getByText('Checklist'));
    expect(getByText('Build portfolio homepage')).toBeTruthy();
  });

  it('lets it go', async () => {
    const { getByText, queryByText } = await renderToday();
    await waitFor(() => expect(getByText('Does this still matter?')).toBeTruthy());
    await fireEvent.press(getByText('Let it go'));
    await waitFor(() => expect(queryByText('Does this still matter?')).toBeNull());
    await fireEvent.press(getByText('Checklist'));
    expect(queryByText('Build portfolio homepage')).toBeNull();
  });
});
