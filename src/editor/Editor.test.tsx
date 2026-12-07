import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { PlanProvider } from '../store';
import { ThemeProvider } from '../theme';
import { Editor } from './Editor';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-location', () => ({}));

describe('Editor, time to leave', () => {
  it('asks where you are going and how, for the real journey time', async () => {
    const { getByLabelText, getByText, queryByText } = await render(
      <ThemeProvider scheme="light">
        <PlanProvider>
          <Editor target={{ kind: 'rem', id: 'm1' }} onClose={() => {}} />
        </PlanProvider>
      </ThemeProvider>,
    );
    await waitFor(() => expect(getByText('Going to')).toBeTruthy());
    expect(getByText(/uses the real journey time/)).toBeTruthy();
    expect(queryByText('Getting there')).toBeNull();
    await fireEvent.changeText(getByLabelText('Going to'), 'Lincoln School');
    expect(getByText('Getting there')).toBeTruthy();
    expect(getByText('Leaving from')).toBeTruthy();
    expect(getByText('Dayli works out the journey when you save.')).toBeTruthy();
    expect(getByText('Until Dayli knows the journey, you’ll get it at 16:00.')).toBeTruthy();
  });
});
