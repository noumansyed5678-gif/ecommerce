import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { fmtKg, type ExerciseEntry, type SetEntry } from '@shared/workouts';
import { Button, Card, IconButton, Row, Text } from '@/components/ui';
import { colors, radius, space, TOUCH } from '@/theme/tokens';

type Props = {
  exercise: ExerciseEntry;
  onAddSet: () => void;
  onChangeSet: (set: number, patch: Partial<SetEntry>) => void;
  onRemoveSet: (set: number) => void;
  onRemove: () => void;
};

/** One exercise in the workout being logged: its sets, editable. */
export function ExerciseEditor({ exercise, onAddSet, onChangeSet, onRemoveSet, onRemove }: Props) {
  return (
    <Card>
      <Row justify="space-between">
        <Text variant="heading" style={styles.flex} numberOfLines={1}>
          {exercise.name}
        </Text>
        <IconButton icon="trash-outline" tone="danger" label={`Remove ${exercise.name}`} onPress={onRemove} />
      </Row>

      <View style={styles.headerRow} importantForAccessibility="no-hide-descendants">
        <Text variant="tiny" tone="muted" style={styles.colSet}>
          SET
        </Text>
        <Text variant="tiny" tone="muted" style={styles.colInput}>
          KG
        </Text>
        <Text variant="tiny" tone="muted" style={styles.colInput}>
          REPS
        </Text>
        <View style={styles.colDone} />
      </View>

      {exercise.sets.map((s, i) => (
        <SetRow
          // Remount rows when sets are added or removed, so typed values
          // never show against the wrong set.
          key={`${i}-${exercise.sets.length}`}
          index={i}
          set={s}
          exercise={exercise.name}
          onChange={(patch) => onChangeSet(i, patch)}
          onRemove={() => onRemoveSet(i)}
        />
      ))}

      <Button label="Add set" icon="add" variant="secondary" onPress={onAddSet} />
    </Card>
  );
}

function SetRow({
  index,
  set,
  exercise,
  onChange,
  onRemove,
}: {
  index: number;
  set: SetEntry;
  exercise: string;
  onChange: (patch: Partial<SetEntry>) => void;
  onRemove: () => void;
}) {
  const n = index + 1;
  return (
    <View style={[styles.row, set.done && styles.rowDone]}>
      <Pressable
        onLongPress={onRemove}
        accessibilityRole="button"
        accessibilityLabel={`Set ${n}. Long press to remove it`}
        style={styles.colSet}
      >
        <Text variant="label" tone="muted">
          {n}
        </Text>
      </Pressable>
      <NumberInput
        value={set.kg}
        decimals
        label={`${exercise} set ${n} weight in kg`}
        onChange={(kg) => onChange({ kg })}
      />
      <NumberInput
        value={set.reps}
        label={`${exercise} set ${n} reps`}
        onChange={(reps) => onChange({ reps })}
      />
      <Pressable
        onPress={() => onChange({ done: !set.done })}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: set.done }}
        accessibilityLabel={`Mark ${exercise} set ${n} done`}
        style={[styles.colDone, styles.check, set.done && styles.checkOn]}
      >
        <Ionicons name="checkmark" size={20} color={set.done ? colors.onAccent : colors.muted} />
      </Pressable>
    </View>
  );
}

/** A numeric field that keeps what you type (e.g. "62.") until it's a number. */
function NumberInput({
  value,
  onChange,
  label,
  decimals = false,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  decimals?: boolean;
}) {
  return (
    <TextInput
      defaultValue={value ? fmtKg(value) : ''}
      placeholder="0"
      placeholderTextColor={colors.muted}
      keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
      inputMode={decimals ? 'decimal' : 'numeric'}
      accessibilityLabel={label}
      selectTextOnFocus
      onChangeText={(t) => {
        const n = Number(t.replace(',', '.'));
        if (Number.isFinite(n) && n >= 0) onChange(decimals ? n : Math.round(n));
      }}
      style={[styles.colInput, styles.input]}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.md },
  rowDone: { backgroundColor: 'rgba(200, 242, 90, 0.06)' },
  colSet: { width: 36, alignItems: 'center', justifyContent: 'center', minHeight: TOUCH },
  colInput: { flex: 1, textAlign: 'center' },
  colDone: { width: TOUCH },
  input: {
    minHeight: TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.ink,
    color: colors.fg,
    fontSize: 16,
  },
  check: {
    height: TOUCH,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
});
