import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { canViewAll } from '@shared/api';
import { AuthProvider, useAuth } from '@/features/auth/AuthProvider';
import { queryClient } from '@/lib/query';
import { colors } from '@/theme/tokens';

SplashScreen.preventAutoHideAsync();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.ink,
    card: colors.bar,
    border: colors.line,
    primary: colors.accent,
    text: colors.fg,
  },
};

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ThemeProvider value={theme}>
            <StatusBar style="light" />
            <RootNavigator />
          </ThemeProvider>
        </AuthProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

/**
 * Which screens exist depends on who is signed in and their role. The
 * same rules are enforced by the database; these guards only decide what
 * to show. The first available screen is where the app opens.
 */
function RootNavigator() {
  const { session, role } = useAuth();
  const ready = session !== undefined && (session === null || role !== undefined);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null; // the splash screen stays up meanwhile

  const signedIn = Boolean(session);
  const isReader = role === 'reader';

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ink } }}>
      {/* People who log workouts: everyone signed in except readers. */}
      <Stack.Protected guard={signedIn && !isReader}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
      {/* Everyone's workouts: admins (can manage) and readers (view only). */}
      <Stack.Protected guard={signedIn && canViewAll(role)}>
        <Stack.Screen name="users" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="account" />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
