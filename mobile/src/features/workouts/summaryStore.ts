import { create } from 'zustand';

/**
 * Which workouts are waiting for (or failed to get) an AI summary. This
 * is short-lived UI state, so it isn't saved: the summary itself is
 * stored with the workout in the database.
 */
type SummaryState = {
  status: Record<string, 'thinking' | 'failed'>;
  set: (id: string, s: 'thinking' | 'failed' | null) => void;
};

export const useSummaryStore = create<SummaryState>()((set) => ({
  status: {},
  set: (id, s) =>
    set((state) => {
      const status = { ...state.status };
      if (s) status[id] = s;
      else delete status[id];
      return { status };
    }),
}));
