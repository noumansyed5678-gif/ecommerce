import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Platform, StyleSheet, View } from 'react-native';
import { Button, Card, IconButton, Notice, Row } from '@/components/ui';
import { useUploadPhoto } from '@/features/workouts/hooks';
import { colors, radius } from '@/theme/tokens';

/**
 * The optional progress photo: take one with the camera or pick one from
 * the library. It's checked (images only, under 5 MB) and uploaded right
 * away, so problems show up before the workout is finished.
 */
export function PhotoField({
  value,
  onChange,
  onBusyChange,
}: {
  value?: string;
  onChange: (url: string | undefined) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const upload = useUploadPhoto();
  const [cameraPermission, requestCamera] = ImagePicker.useCameraPermissions();

  const handle = async (result: ImagePicker.ImagePickerResult) => {
    if (result.canceled || !result.assets[0]) return;
    onBusyChange?.(true);
    try {
      onChange(await upload.mutateAsync(result.assets[0]));
    } catch {
      // The message is shown from upload.error below.
    } finally {
      onBusyChange?.(false);
    }
  };

  const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8 };

  const takePhoto = async () => {
    if (!cameraPermission?.granted) {
      const res = await requestCamera();
      if (!res.granted) return;
    }
    await handle(await ImagePicker.launchCameraAsync(options));
  };

  const pickPhoto = async () => handle(await ImagePicker.launchImageLibraryAsync(options));

  const busy = upload.isPending;

  return (
    <Card title="Progress photo" meta="Optional · images up to 5 MB">
      {value ? (
        <View>
          <Image
            source={{ uri: value }}
            style={styles.preview}
            contentFit="cover"
            accessibilityLabel="Progress photo preview"
          />
          <View style={styles.remove}>
            <IconButton icon="close" label="Remove photo" onPress={() => onChange(undefined)} />
          </View>
        </View>
      ) : null}
      <Row>
        {Platform.OS !== 'web' ? (
          <Button
            label={value ? 'Retake' : 'Take photo'}
            icon="camera-outline"
            variant="secondary"
            onPress={takePhoto}
            loading={busy}
          />
        ) : null}
        <Button
          label={busy ? 'Uploading photo…' : value ? 'Change photo' : 'Choose photo'}
          icon="image-outline"
          variant="secondary"
          onPress={pickPhoto}
          disabled={busy}
        />
      </Row>
      {upload.error ? <Notice tone="danger">{upload.error.message}</Notice> : null}
      {cameraPermission && !cameraPermission.granted && !cameraPermission.canAskAgain ? (
        <Notice>Camera access is off for Gym Tracker. You can turn it on in Settings.</Notice>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  preview: {
    width: '100%',
    aspectRatio: 4 / 3,
    maxHeight: 320,
    borderRadius: radius.md,
    backgroundColor: colors.ink,
  },
  remove: { position: 'absolute', top: 8, right: 8 },
});
