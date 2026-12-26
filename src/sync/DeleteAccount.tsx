import { useState } from 'react';
import { View } from 'react-native';

import { Button, Text } from '../components';
import { useAuth } from './Auth';

/** Delete the account, asked twice because it can't be undone. */
export function DeleteAccount() {
  const { deleteAccount } = useAuth();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const confirm = async () => {
    setBusy(true);
    setNote(null);
    // When it works the session ends, and this card goes back to "Sign in".
    const problem = await deleteAccount().catch(() => 'Something went wrong. Try again.');
    setNote(problem);
    setBusy(false);
  };

  if (!asking)
    return <Button label="Delete account" kind="danger" onPress={() => setAsking(true)} />;
  return (
    <View style={{ gap: 10 }} accessibilityLiveRegion="polite">
      <Text variant="h3">Delete your account?</Text>
      <Text tone="muted">
        Your account and everything saved in it are deleted for good, including reminders you share.
        The plan on this phone stays here.
      </Text>
      {note ? <Text tone="ink2">{note}</Text> : null}
      <Button
        label={busy ? 'Deleting…' : 'Delete for good'}
        kind="danger"
        disabled={busy}
        onPress={confirm}
      />
      <Button
        label="Keep my account"
        kind="secondary"
        disabled={busy}
        onPress={() => {
          setAsking(false);
          setNote(null);
        }}
      />
    </View>
  );
}
