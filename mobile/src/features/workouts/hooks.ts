import { useMutation, useQuery } from '@tanstack/react-query';
import { File } from 'expo-file-system';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';
import {
  fetchWorkouts,
  PremiumRequiredError,
  saveSummary,
  saveWorkouts,
  summarizeWorkout,
  uploadProgressPhoto,
} from '@shared/api';
import { photoExtension, photoProblem, type PickedFile } from '@shared/photos';
import { buildSampleWorkouts, finishWorkout, type Workout } from '@shared/workouts';
import { useUserId } from '@/features/auth/AuthProvider';
import { keys, queryClient } from '@/lib/query';
import { supabase } from '@/lib/supabase';
import { useDraftStore } from './draftStore';
import { useSummaryStore } from './summaryStore';

/** The signed-in person's workouts, oldest first. */
export function useWorkouts() {
  const userId = useUserId();
  return useQuery({
    queryKey: keys.workouts(userId),
    queryFn: () => fetchWorkouts(supabase, userId),
  });
}

/** Adds a just-saved workout to the cache without refetching everything. */
function addToCache(userId: string, ws: Workout[]) {
  queryClient.setQueryData<Workout[]>(keys.workouts(userId), (old = []) =>
    [...old.filter((o) => !ws.some((w) => w.id === o.id)), ...ws].sort((a, b) =>
      a.startedAt.localeCompare(b.startedAt),
    ),
  );
}

/** Asks the AI for a summary in the background and stores it. */
async function summarize(userId: string, w: Workout) {
  const setStatus = useSummaryStore.getState().set;
  setStatus(w.id, 'thinking');
  try {
    const summary = await summarizeWorkout(supabase, w);
    await saveSummary(supabase, w.id, summary);
    queryClient.setQueryData<Workout[]>(keys.workouts(userId), (old) =>
      old?.map((x) => (x.id === w.id ? { ...x, summary } : x)),
    );
    setStatus(w.id, null);
  } catch (e) {
    // The workout is saved either way; it just shows without a summary.
    // Without Premium that's expected, not a failure. The app doesn't
    // advertise Premium, since it can't be bought here (App Store rules).
    setStatus(w.id, e instanceof PremiumRequiredError ? null : 'failed');
  }
}

/**
 * Finishes the draft: saves it to the account, clears the draft, then asks
 * for a summary in the background. If saving fails, the draft is kept so
 * nothing is lost and the person can try again.
 */
export function useFinishWorkout() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async (draft: Workout) => {
      const finished = finishWorkout(draft);
      await saveWorkouts(supabase, [finished]);
      return finished;
    },
    onSuccess: (finished) => {
      addToCache(userId, [finished]);
      useDraftStore.getState().reset();
      void summarize(userId, finished);
    },
  });
}

/** Adds twelve weeks of sample workouts to the account. */
export function useLoadSamples() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async () => {
      const ws = buildSampleWorkouts();
      await saveWorkouts(supabase, ws);
      return ws;
    },
    onSuccess: (ws) => addToCache(userId, ws),
  });
}

/** The details of a picked photo that the upload rules need. */
export function describeAsset(asset: ImagePickerAsset): PickedFile {
  const name = asset.fileName ?? asset.uri.split('/').pop() ?? 'photo.jpg';
  return { name, type: asset.mimeType ?? 'image/jpeg', size: asset.fileSize ?? asset.file?.size };
}

/**
 * Uploads a picked photo to the person's folder in progress-photos and
 * returns its link. Checks the type and size first, with a polite message.
 */
export function useUploadPhoto() {
  const userId = useUserId();
  return useMutation({
    mutationFn: async (asset: ImagePickerAsset) => {
      const file = describeAsset(asset);
      const problem = photoProblem(file);
      if (problem) throw new Error(problem);
      const body =
        Platform.OS === 'web' && asset.file
          ? asset.file
          : await new File(asset.uri).arrayBuffer();
      if (file.size === undefined && body instanceof ArrayBuffer) {
        const sized = photoProblem({ ...file, size: body.byteLength });
        if (sized) throw new Error(sized);
      }
      return uploadProgressPhoto(supabase, userId, body, file.type, photoExtension(file));
    },
  });
}
