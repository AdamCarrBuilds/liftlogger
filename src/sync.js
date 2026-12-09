import { supabase } from './supabase';

// Row <-> app-state conversions. Timestamps are epoch ms in the app and timestamptz in Postgres.
const iso = (ms) => (ms ? new Date(ms).toISOString() : null);
const ms = (t) => (t ? new Date(t).getTime() : null);

const workoutRow = (userId, w) => ({
  user_id: userId,
  id: w.id,
  name: w.name,
  template_id: w.templateId || null,
  started_at: iso(w.startedAt),
  ended_at: iso(w.endedAt),
  exercises: w.exercises,
  updated_at: new Date().toISOString(),
});
const fromWorkoutRow = (r) => ({
  id: r.id,
  name: r.name,
  templateId: r.template_id,
  startedAt: ms(r.started_at),
  endedAt: ms(r.ended_at),
  exercises: r.exercises,
});
const templateRow = (userId, t, position) => ({
  user_id: userId,
  id: t.id,
  name: t.name,
  exercises: t.exercises,
  position,
  updated_at: new Date().toISOString(),
});
const fromTemplateRow = (r) => ({ id: r.id, name: r.name, exercises: r.exercises });

const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};

export async function pullRemote(userId) {
  const [templates, workouts, settings] = await Promise.all([
    supabase.from('templates').select('*').order('position'),
    supabase.from('workouts').select('*').order('started_at', { ascending: false }),
    supabase.from('settings').select('data').maybeSingle(),
  ]);
  return {
    templates: must(templates).map(fromTemplateRow),
    workouts: must(workouts).map(fromWorkoutRow),
    settings: must(settings)?.data || null,
  };
}

export async function touchProfile(user) {
  await supabase.from('profiles').upsert({
    user_id: user.id,
    email: user.email,
    display_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
    last_seen_at: new Date().toISOString(),
  });
}

// What the server should hold, in comparable form.
export function snapshot(state) {
  return {
    templates: Object.fromEntries(state.templates.map((t, i) => [t.id, JSON.stringify([t.name, t.exercises, i])])),
    workouts: Object.fromEntries(state.workouts.map((w) => [w.id, JSON.stringify(w)])),
    settings: JSON.stringify(state.settings || {}),
  };
}

// Send only what changed since `prev` (the last snapshot the server confirmed).
export async function pushDiff(userId, prev, state) {
  const next = snapshot(state);
  const ops = [];

  const tUp = state.templates.map((t, i) => [t, i]).filter(([t]) => prev.templates[t.id] !== next.templates[t.id]);
  if (tUp.length) ops.push(supabase.from('templates').upsert(tUp.map(([t, i]) => templateRow(userId, t, i))));
  const tDel = Object.keys(prev.templates).filter((id) => !(id in next.templates));
  if (tDel.length) ops.push(supabase.from('templates').delete().in('id', tDel));

  const wUp = state.workouts.filter((w) => prev.workouts[w.id] !== next.workouts[w.id]);
  if (wUp.length) ops.push(supabase.from('workouts').upsert(wUp.map((w) => workoutRow(userId, w))));
  const wDel = Object.keys(prev.workouts).filter((id) => !(id in next.workouts));
  if (wDel.length) ops.push(supabase.from('workouts').delete().in('id', wDel));

  if (prev.settings !== next.settings)
    ops.push(supabase.from('settings').upsert({ user_id: userId, data: state.settings, updated_at: new Date().toISOString() }));

  for (const res of await Promise.all(ops)) must(res);
  return next;
}

export const emptySnapshot = { templates: {}, workouts: {}, settings: null };

// First login on a device: keep everything from both sides. Server templates and settings win;
// local workouts and custom templates that the server doesn't have yet are kept and uploaded.
export function mergeOnLogin(local, remote, seedIds) {
  const hasRemote = remote.templates.length || remote.workouts.length || remote.settings;
  if (!hasRemote) return { state: local, synced: emptySnapshot };
  const remoteT = new Set(remote.templates.map((t) => t.id));
  const remoteW = new Set(remote.workouts.map((w) => w.id));
  const templates = [
    ...remote.templates,
    ...local.templates.filter((t) => !remoteT.has(t.id) && !seedIds.has(t.id)),
  ];
  const workouts = [...remote.workouts, ...local.workouts.filter((w) => !remoteW.has(w.id))].sort(
    (a, b) => b.startedAt - a.startedAt
  );
  const settings = remote.settings ? { ...local.settings, ...remote.settings } : local.settings;
  const remoteState = { templates: remote.templates, workouts: remote.workouts, settings: remote.settings };
  const synced = snapshot({ ...remoteState, settings: remote.settings || {} });
  if (!remote.settings) synced.settings = null;
  return { state: { ...local, templates: remote.templates.length ? templates : local.templates, workouts, settings }, synced };
}
