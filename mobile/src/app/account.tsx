import { router } from 'expo-router';
import { useState } from 'react';
import { fmtDate } from '@shared/workouts';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Notice, PageHeader, Screen, Stack, Text, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { authMessage, changePassword, signOut } from '@/features/auth/actions';
import { usePremiumUntil } from '@/features/premium/hooks';
import { space } from '@/theme/tokens';

/** Who's signed in, change password, the All users page, sign out. */
export default function AccountScreen() {
  const { session, role } = useAuth();
  const premiumUntil = usePremiumUntil().data;
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  const save = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await changePassword(password);
      setPassword('');
      setMessage({ ok: true, text: 'Your password has been changed.' });
    } catch (e) {
      setMessage({ ok: false, text: authMessage(e) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.column}>
        <Stack gap={space.xl}>
          <PageHeader title="Account" back={role !== 'reader'} />

          <Card>
            <Text variant="small" tone="muted">
              Signed in as
            </Text>
            <Text variant="label" numberOfLines={1}>
              {session?.user.email}
            </Text>
            {role ? (
              <Text variant="small" tone="accent">
                {role === 'admin' ? 'Admin' : 'Reader (view only)'}
              </Text>
            ) : null}
            {premiumUntil ? (
              <Text variant="small" tone="accent">
                Premium until {fmtDate(premiumUntil)}
              </Text>
            ) : null}
          </Card>

          <Card title="Change password">
            <TextField
              label="New password (at least 8 characters)"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              onSubmitEditing={save}
            />
            {message ? <Notice tone={message.ok ? 'accent' : 'danger'}>{message.text}</Notice> : null}
            <Button label="Save new password" onPress={save} loading={busy} disabled={!password} />
          </Card>

          {role ? (
            <Button
              label={role === 'admin' ? 'Admin: manage users and photos' : 'View all users’ workouts'}
              icon="people-outline"
              variant="secondary"
              size="lg"
              onPress={() => router.push('/users')}
            />
          ) : null}

          <Button label="Sign out" icon="log-out-outline" variant="secondary" size="lg" onPress={signOut} />
        </Stack>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  column: { width: '100%', maxWidth: 560, alignSelf: 'center' },
});
