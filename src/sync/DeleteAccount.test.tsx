import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';

import { Text } from '../components';
import { ThemeProvider } from '../theme';
import { AuthProvider, useAuth } from './Auth';
import { supabase } from './client';
import { DeleteAccount } from './DeleteAccount';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(async () => null), removeItem: jest.fn(async () => {}) },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('./client', () => {
  let listener: (e: string, s: unknown) => void = () => {};
  return {
    supabase: {
      rpc: jest.fn(async () => ({ error: null })),
      auth: {
        getSession: async () => ({ data: { session: { user: { id: 'u1' } } } }),
        onAuthStateChange: (f: typeof listener) => {
          listener = f;
          return { data: { subscription: { unsubscribe: () => {} } } };
        },
        signOut: jest.fn(async () => listener('SIGNED_OUT', null)),
      },
    },
  };
});

const rpc = supabase!.rpc as unknown as jest.Mock;
const signOut = supabase!.auth.signOut as unknown as jest.Mock;

function Account() {
  const { session } = useAuth();
  return session ? <DeleteAccount /> : <Text>Signed out</Text>;
}
const open = async () => {
  const s = await render(
    <ThemeProvider scheme="light">
      <AuthProvider>
        <Account />
      </AuthProvider>
    </ThemeProvider>,
  );
  await waitFor(() => s.getByText('Delete account'));
  await fireEvent.press(s.getByText('Delete account'));
  return s;
};

beforeEach(() => jest.clearAllMocks());

describe('DeleteAccount', () => {
  it('asks first, and keeps the account when told to', async () => {
    const s = await open();
    expect(s.getByText('Delete your account?')).toBeTruthy();
    await fireEvent.press(s.getByText('Keep my account'));
    expect(s.getByText('Delete account')).toBeTruthy();
    expect(rpc).not.toHaveBeenCalled();
  });

  it('deletes the account, then signs out on this phone', async () => {
    const s = await open();
    await act(async () => fireEvent.press(s.getByText('Delete for good')));
    await waitFor(() => s.getByText('Signed out'));
    expect(rpc).toHaveBeenCalledWith('delete_my_account');
    expect(signOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('dayli.synced.u1');
  });

  it('stays signed in and says so when it fails', async () => {
    rpc.mockResolvedValueOnce({ error: { message: 'offline' } });
    const s = await open();
    await act(async () => fireEvent.press(s.getByText('Delete for good')));
    await waitFor(() => s.getByText(/Could not delete your account/));
    expect(signOut).not.toHaveBeenCalled();
  });
});
