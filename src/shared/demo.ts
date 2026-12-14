import type { DbSnapshot } from './types';

export type DemoRows = Pick<DbSnapshot, 'rolls' | 'usage' | 'gcodeJobs'>;
export type DemoChange = { action: 'clear' } | { action: 'auto' | 'add' | 'undo'; rows: DemoRows };

// Never infer ownership from a prefix. Older demo jobs have a known id, hash and session.
export function demoRows(data: DemoRows): DemoRows {
  const rolls = data.rolls.filter(r => r.seed === true);
  const ids = new Set(rolls.map(r => r.id));
  return {
    rolls,
    usage: data.usage.filter(u => ids.has(u.rollId)),
    gcodeJobs: data.gcodeJobs.filter(j => j.seed === true ||
      (j.id === 'seed-job-01' && j.fileHash === 'seed-job-hash-01' && j.sessionKey === '21552_p2_EXTERN_THOMAS_EDUADRO')),
  };
}

// Insert only missing demo items. A real roll with a matching id must never receive demo usage.
export function demoChanges(data: DbSnapshot, change: DemoChange): DemoRows {
  if (change.action === 'clear') return demoRows(data);
  if (change.action === 'auto' && (data.settings.seeded || data.rolls.length || data.usage.length ||
      data.shopping.length || data.orders.length || data.gcodeJobs.length)) {
    return { rolls: [], usage: [], gcodeJobs: [] };
  }
  const incoming = demoRows(change.rows);
  const taken = new Set([...data.rolls.map(r => r.id), ...data.usage.map(u => u.rollId)]);
  const rolls = incoming.rolls.filter(r => !taken.has(r.id));
  const ids = new Set(rolls.map(r => r.id));
  const used = new Set(data.usage.map(u => u.id));
  const jobs = new Set(data.gcodeJobs.map(j => j.id));
  const source = new Set(incoming.rolls.map(r => r.id));
  return {
    rolls,
    usage: incoming.usage.filter(u => ids.has(u.rollId) && !used.has(u.id)),
    gcodeJobs: incoming.gcodeJobs.filter(j => !jobs.has(j.id)).map(j => ({
      ...j, seed: true, filaments: j.filaments.map(slot =>
        slot.suggestedRollId && source.has(slot.suggestedRollId) && !ids.has(slot.suggestedRollId)
          && !data.rolls.some(r => r.seed && r.id === slot.suggestedRollId)
          ? { ...slot, suggestedRollId: undefined } : slot),
    })),
  };
}

export function applyDemoToSnapshot(data: DbSnapshot, change: DemoChange) {
  const rows = demoChanges(data, change);
  const merge = <T extends {id: string}>(current: T[], delta: T[]) => {
    const ids = new Set(delta.map(r => r.id));
    return change.action === 'clear' ? current.filter(r => !ids.has(r.id)) : [...current, ...delta];
  };
  data.rolls = merge(data.rolls, rows.rolls);
  data.usage = merge(data.usage, rows.usage);
  data.gcodeJobs = merge(data.gcodeJobs, rows.gcodeJobs);
  data.settings.seeded = true;
  return data;
}
