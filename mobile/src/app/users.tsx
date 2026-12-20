import { router } from 'expo-router';
import { useState } from 'react';
import type { AdminUser, Role } from '@shared/api';
import { fmtDate, plural, type Workout } from '@shared/workouts';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Grid,
  IconButton,
  Loading,
  Notice,
  PageHeader,
  Row,
  Screen,
  SegmentedControl,
  Stack,
  Text,
} from '@/components/ui';
import { WorkoutCard } from '@/components/workouts/WorkoutCard';
import { useDeleteFromWorkout, useSetRole, useUsers, useUserWorkouts } from '@/features/admin/hooks';
import { useAuth } from '@/features/auth/AuthProvider';
import { confirm } from '@/lib/confirm';

const ROLE_OPTIONS = [
  { value: 'user', label: 'User' },
  { value: 'reader', label: 'Reader' },
  { value: 'admin', label: 'Admin' },
] as const;
type RoleKey = (typeof ROLE_OPTIONS)[number]['value'];
const toKey = (r: Role): RoleKey => r ?? 'user';
const fromKey = (k: RoleKey): Role => (k === 'user' ? null : k);

/**
 * Everyone's workouts. Admins can also change roles and delete workouts or
 * photos; readers only look. The database enforces the same split.
 */
export default function UsersScreen() {
  const { role } = useAuth();
  const canManage = role === 'admin';
  const users = useUsers();

  return (
    <Screen
      edges={['top', 'bottom']}
      onRefresh={() => users.refetch()}
      refreshing={users.isRefetching}
    >
      <PageHeader
        title={canManage ? 'Admin' : 'All users'}
        back={canManage}
        right={
          canManage ? undefined : (
            <IconButton icon="person-outline" label="Account" onPress={() => router.push('/account')} />
          )
        }
      />
      {!canManage ? (
        <Notice>
          You have a reader account: you can view everyone’s workouts and photos, but not change anything.
        </Notice>
      ) : null}

      {users.isPending ? (
        <Loading />
      ) : users.isError ? (
        <ErrorState message={users.error.message} onRetry={() => users.refetch()} />
      ) : (
        <Stack>
          <Text variant="heading" role="heading">
            Users ({users.data.length})
          </Text>
          <Grid>
            {users.data.map((u) => (
              <UserCard key={u.user_id} user={u} canManage={canManage} />
            ))}
          </Grid>
        </Stack>
      )}
    </Screen>
  );
}

function UserCard({ user: u, canManage }: { user: AdminUser; canManage: boolean }) {
  const { session } = useAuth();
  const isMe = u.user_id === session?.user.id;
  const [open, setOpen] = useState(false);
  const setRole = useSetRole();

  const changeRole = async (key: RoleKey) => {
    const next = fromKey(key);
    const what =
      next === 'admin'
        ? 'They’ll be able to see everyone’s workouts, delete any workout or photo, and change roles.'
        : next === 'reader'
          ? 'They’ll be able to view everyone’s workouts and photos, but can’t log or change anything.'
          : 'They’ll only see their own workouts.';
    const mine = isMe ? '\n\nThis is your own account: you’ll lose admin access.' : '';
    const label = ROLE_OPTIONS.find((o) => o.value === key)!.label;
    if (!(await confirm(`Make ${u.email} ${key === 'admin' ? 'an' : 'a'} ${label.toLowerCase()}?`, what + mine, 'Change role')))
      return;
    setRole.mutate({ userId: u.user_id, role: next });
  };

  return (
    <Card>
      <Row justify="space-between">
        <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
          <Text variant="label" numberOfLines={1}>
            {u.email}
            {isMe ? ' (you)' : ''}
          </Text>
          <Text variant="small" tone="muted">
            {plural(u.workout_count, 'workout')} · {plural(u.photo_count, 'photo')} · joined{' '}
            {fmtDate(u.created_at)}
          </Text>
        </Stack>
        {u.role ? <Badge tone={u.role === 'admin' ? 'accent' : 'outline'} label={u.role === 'admin' ? 'Admin' : 'Reader'} /> : null}
      </Row>

      {canManage ? (
        <SegmentedControl
          label={`Role for ${u.email}`}
          options={[...ROLE_OPTIONS]}
          value={toKey(u.role)}
          onChange={changeRole}
          disabled={setRole.isPending}
        />
      ) : null}
      {setRole.error ? <Notice tone="danger">{setRole.error.message}</Notice> : null}

      {u.workout_count > 0 ? (
        <Button
          label={open ? 'Hide workouts' : 'Show workouts'}
          icon={open ? 'chevron-up' : 'chevron-down'}
          variant="secondary"
          onPress={() => setOpen(!open)}
        />
      ) : null}
      {open ? <UserWorkouts userId={u.user_id} canManage={canManage} /> : null}
    </Card>
  );
}

function UserWorkouts({ userId, canManage }: { userId: string; canManage: boolean }) {
  const workouts = useUserWorkouts(userId);
  const remove = useDeleteFromWorkout();

  const onDelete = async (w: Workout, what: 'photo' | 'workout') => {
    const ok = await confirm(
      what === 'photo' ? `Delete the photo from “${w.name}”?` : `Delete “${w.name}” (${fmtDate(w.startedAt)})?`,
      what === 'photo' ? 'This can’t be undone.' : 'Its exercises, sets and photo go too. This can’t be undone.',
    );
    if (ok) remove.mutate({ userId, workout: w, what });
  };

  if (workouts.isPending) return <Loading />;
  if (workouts.isError) return <ErrorState message={workouts.error.message} onRetry={() => workouts.refetch()} />;
  if (workouts.data.length === 0) return <EmptyState message="No workouts." />;

  return (
    <Stack>
      {remove.error ? <Notice tone="danger">{remove.error.message}</Notice> : null}
      {workouts.data.map((w) => (
        <WorkoutCard
          key={w.id}
          workout={w}
          actions={
            canManage ? (
              <Row>
                {w.photoUrl ? (
                  <Button
                    label="Delete photo"
                    variant="danger"
                    icon="image-outline"
                    disabled={remove.isPending}
                    onPress={() => onDelete(w, 'photo')}
                  />
                ) : null}
                <Button
                  label="Delete workout"
                  variant="danger"
                  icon="trash-outline"
                  disabled={remove.isPending}
                  onPress={() => onDelete(w, 'workout')}
                />
              </Row>
            ) : undefined
          }
        />
      ))}
    </Stack>
  );
}
