import { supabase, WEB_URL } from '@/lib/supabase';

// Sign-in actions. Each returns a message to show the person, or null
// when they're now signed in (the navigator then moves on by itself).
// Confirmation and reset emails open the website, which finishes the job.

export async function signIn(email: string, password: string): Promise<string | null> {
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  return null;
}

export async function signUp(email: string, password: string): Promise<string | null> {
  if (password.length < 8) throw new Error('Please use a password of at least 8 characters.');
  const { data, error } = await supabase.auth.signUp({
    email: email.trim(),
    password,
    options: { emailRedirectTo: WEB_URL },
  });
  if (error) throw error;
  // Supabase hides whether an email is taken: an existing account comes
  // back as "success" with no identities, and no email is sent.
  if (data.user && data.user.identities?.length === 0) {
    throw new Error(
      'There’s already an account with this email. Sign in, or tap “Forgot password?” to set a password.',
    );
  }
  if (!data.session) {
    return `Almost there: we sent a confirmation link to ${email.trim()}. Open it, then sign in here.`;
  }
  return null;
}

export async function resetPassword(email: string): Promise<string> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${WEB_URL}/account`,
  });
  if (error) throw error;
  return `If ${email.trim()} has an account, a link to set a new password is on its way.`;
}

export async function changePassword(password: string): Promise<void> {
  if (password.length < 8) throw new Error('Please use a password of at least 8 characters.');
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw error;
}

export async function signOut(): Promise<void> {
  await supabase.auth.signOut();
}

/** Supabase's messages, in plainer words where it helps. */
export function authMessage(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials'))
    return 'That email and password don’t match. Check them, or create an account.';
  if (m.includes('email not confirmed'))
    return 'Please confirm your email first: open the link we sent you, then sign in.';
  if (m.includes('already registered'))
    return 'There’s already an account with that email. Sign in instead.';
  if (m.includes('rate limit'))
    return 'Too many emails sent just now. Please wait a few minutes and try again.';
  if (m.includes('network') || m.includes('fetch'))
    return 'Can’t reach the server. Check your connection and try again.';
  return message;
}
