import { useQuery } from '@tanstack/react-query';
import { fetchPremiumUntil } from '@shared/payments';
import { useAuth } from '@/features/auth/AuthProvider';
import { keys } from '@/lib/query';
import { supabase } from '@/lib/supabase';

/**
 * When the person's Premium ends, or null without it. It's bought on the
 * website only: Apple doesn't allow outside checkouts for digital features
 * in iPhone apps, so this app shows the status and nothing about buying.
 */
export function usePremiumUntil() {
  const userId = useAuth().session?.user.id;
  return useQuery({
    queryKey: keys.premium(userId ?? ''),
    queryFn: () => fetchPremiumUntil(supabase, userId!),
    enabled: Boolean(userId),
  });
}
