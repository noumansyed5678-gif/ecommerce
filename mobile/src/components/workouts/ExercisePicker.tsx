import { useState } from 'react';
import { COMMON_EXERCISES } from '@shared/workouts';
import { Button, Card, Chip, Row, Text, TextField } from '@/components/ui';

/**
 * Search box plus suggestions. Suggestions put exercises this person has
 * logged before first, then the common ones.
 */
export function ExercisePicker({
  recent,
  exclude,
  onPick,
  onClose,
}: {
  recent: string[];
  exclude: string[];
  onPick: (name: string) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const all = [...new Set([...recent, ...COMMON_EXERCISES])].filter((n) => !exclude.includes(n));
  const matches = q ? all.filter((n) => n.toLowerCase().includes(q)) : all;
  const exact = all.some((n) => n.toLowerCase() === q) || exclude.some((n) => n.toLowerCase() === q);

  const submit = () => {
    if (matches.length > 0) onPick(matches[0]);
    else if (query.trim()) onPick(query.trim());
  };

  return (
    <Card title="Add exercise">
      <TextField
        label="Search or type a new exercise"
        value={query}
        onChangeText={setQuery}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={submit}
      />
      <Row>
        {matches.slice(0, 12).map((name) => (
          <Chip key={name} label={name} onPress={() => onPick(name)} />
        ))}
      </Row>
      {q && !exact ? (
        <Button label={`Add “${query.trim()}”`} icon="add" variant="secondary" onPress={() => onPick(query.trim())} />
      ) : null}
      {matches.length === 0 && !q ? (
        <Text variant="small" tone="muted">
          Every suggestion is already in this workout.
        </Text>
      ) : null}
      <Button label="Cancel" variant="ghost" onPress={onClose} />
    </Card>
  );
}
