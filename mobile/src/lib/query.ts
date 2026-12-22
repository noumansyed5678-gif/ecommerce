import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

/**
 * Server data (workouts, roles, users) lives in this cache. Screens read
 * it with hooks and never keep their own copies, so every screen shows
 * the same data and refreshes together.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 30_000, retry: 1 },
    mutations: { retry: 0 },
  },
});

// Refetch stale data when the app comes back to the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) =>
    focusManager.setFocused(state === 'active'),
  );
}

/** Every cache key in one place, so invalidation can't drift out of sync. */
export const keys = {
  role: (userId: string) => ['role', userId] as const,
  workouts: (userId: string) => ['workouts', userId] as const,
  premium: (userId: string) => ['premium', userId] as const,
  users: () => ['users'] as const,
};
