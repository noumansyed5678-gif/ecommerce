import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Notice, Row, Screen, Stack, Text, TextField } from '@/components/ui';
import { authMessage, resetPassword, signIn, signUp } from '@/features/auth/actions';
import { colors, radius, space } from '@/theme/tokens';

type Mode = 'signin' | 'signup';

/** Sign in, create an account, or ask for a password-reset email. */
export default function LoginScreen() {
  const [mode, setMode] = useState<Mode>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const signingUp = mode === 'signup';

  const run = async (action: () => Promise<string | null>) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      // A returned message is news for the person; success with no message
      // means they're signed in and the app moves on by itself.
      setNotice(await action());
    } catch (e) {
      setError(authMessage(e));
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    void run(() => (signingUp ? signUp(email, password) : signIn(email, password)));
  };

  const forgot = () => {
    if (!email.trim()) {
      setError('Type your email above first, then tap “Forgot password?”.');
      return;
    }
    void run(() => resetPassword(email));
  };

  const switchMode = () => {
    setMode(signingUp ? 'signin' : 'signup');
    setError(null);
    setNotice(null);
  };

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.center}>
        <Stack gap={space.xl} style={styles.column}>
          <View style={styles.brand}>
            <View style={styles.logo}>
              <Ionicons name="barbell" size={28} color={colors.onAccent} />
            </View>
            <Text variant="title">Gym Tracker</Text>
            <Text tone="muted" style={styles.centerText}>
              {signingUp
                ? 'Create an account to save your workouts and photos.'
                : 'Sign in to see your workouts on any device.'}
            </Text>
          </View>

          <Card title={signingUp ? 'Create account' : 'Sign in'}>
            <TextField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
            />
            <TextField
              label={signingUp ? 'Password (at least 8 characters)' : 'Password'}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={signingUp ? 'new-password' : 'current-password'}
              textContentType={signingUp ? 'newPassword' : 'password'}
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            {error ? <Notice tone="danger">{error}</Notice> : null}
            {notice ? <Notice tone="accent">{notice}</Notice> : null}
            <Button
              label={signingUp ? 'Create account' : 'Sign in'}
              size="lg"
              onPress={submit}
              loading={busy}
            />
            {!signingUp ? (
              <Button label="Forgot password?" variant="ghost" onPress={forgot} disabled={busy} />
            ) : null}
          </Card>

          <Row justify="center" gap={space.xs}>
            <Text tone="muted">{signingUp ? 'Already have an account?' : 'New here?'}</Text>
            <Button
              label={signingUp ? 'Sign in' : 'Create an account'}
              variant="ghost"
              onPress={switchMode}
            />
          </Row>
        </Stack>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  column: { width: '100%', maxWidth: 440 },
  brand: { alignItems: 'center', gap: space.sm },
  logo: {
    width: 56,
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerText: { textAlign: 'center' },
});
