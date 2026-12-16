import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { ThemeProvider } from '../theme';
import { PlusScreen } from './PlusScreen';

jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  SafeAreaView: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

describe('PlusScreen', () => {
  it('shows both plans and says purchases are not on yet', async () => {
    const s = await render(
      <ThemeProvider scheme="light">
        <PlusScreen />
      </ThemeProvider>,
    );
    expect(s.getByText('Dayli Free')).toBeTruthy();
    expect(s.getByText('Calendar sync')).toBeTruthy();
    expect(s.getByText('Your current plan: Dayli Free')).toBeTruthy();
    fireEvent.press(s.getByText('Try Plus free for 14 days'));
    await waitFor(() => expect(s.getByText(/isn’t on sale yet/)).toBeTruthy());
  });
});
