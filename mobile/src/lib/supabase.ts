// The app's Supabase client. The sign-in is kept in expo-sqlite's
// localStorage (Expo's recommended store for Supabase), so it survives
// app restarts. Only public values are used: the publishable key is safe
// in an app; data access is controlled by the database's rules.
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!url || !key) {
  throw new Error(
    'Supabase is not configured: copy mobile/.env.example to mobile/.env.local',
  );
}

export const supabase = createClient(url, key, {
  auth: {
    storage: localStorage,
    autoRefreshToken: true,
    persistSession: true,
    // Phones have no page URL to read a sign-in from.
    detectSessionInUrl: false,
  },
});

// Refresh the sign-in only while the app is in the foreground.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}

/** The website, where confirmation and password-reset emails send people. */
export const WEB_URL =
  process.env.EXPO_PUBLIC_WEB_URL ?? 'https://gym-tracker-noumansyed.vercel.app';
