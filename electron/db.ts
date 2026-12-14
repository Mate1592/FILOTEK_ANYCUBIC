import { demoChanges, type DemoChange } from '../src/shared/demo';
import { t } from '../src/shared/i18nCatalog';
import fs from 'node:fs';
import path from 'node:path';
import initSqlJs, { type Database, type SqlJsStatic } from 'sql.js';
import type { DbSnapshot, Language, GcodeJob, ProductOrder, Roll, Settings, ShoppingItem, UsageEntry } from '../src/shared/types';
import type { SliceJob } from '../src/shared/slicing';
import type { Opportunity, OpportunityRecommendation } from '../src/shared/opportunities';

const SCHEMA_VERSION = 4;

const SCHEMA = `
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS rolls (
  id TEXT PRIMARY KEY,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS usage (
  id TEXT PRIMARY KEY,
  roll_id TEXT NOT NULL,
  grams REAL NOT NULL,
  at TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  origin TEXT DEFAULT 'manual',
  job_name TEXT DEFAULT ''
);
CREATE INDEX IF NOT EXISTS usage_roll ON usage(roll_id);
CREATE INDEX IF NOT EXISTS usage_at ON usage(at);
CREATE TABLE IF NOT EXISTS shopping (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS gcode_jobs (id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS projects (id TEXT PRIMARY KEY, name TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS project_jobs (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects(id),
  created_at TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS project_jobs_created ON project_jobs(created_at DESC);
CREATE TABLE IF NOT EXISTS research_opportunities (
  id TEXT PRIMARY KEY,
  week TEXT NOT NULL,
  data TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS opportunity_week ON research_opportunities(week DESC);
`;

/**
 * Almacén SQLite (sql.js / WASM). La BD vive en memoria y se vuelca a disco
 * de forma atómica (archivo temporal + rename) tras cada cambio, con un
 * pequeño debounce para agrupar ráfagas.
 */
export class FilotecaDb {
  private SQL!: SqlJsStatic;
  private db!: Database;
  private flushTimer: NodeJS.Timeout | null = null;
  readonly file: string;

  constructor(dir: string) {
    fs.mkdirSync(dir, { recursive: true });
    this.file = path.join(dir, 'filoteca.db');
  }

  async init(lang: Language = 'es'): Promise<void> {
    const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
    const wasmBinary = fs.readFileSync(wasmPath);
    this.SQL = await initSqlJs({ wasmBinary: wasmBinary.buffer.slice(wasmBinary.byteOffset, wasmBinary.byteOffset + wasmBinary.byteLength) as ArrayBuffer });
    const dbExists = fs.existsSync(this.file);
    let needsFlush = !dbExists;
    if (dbExists) {
      try {
        this.db = new this.SQL.Database(fs.readFileSync(this.file));
        this.db.exec('SELECT count(*) FROM sqlite_master');
      } catch (err) {
        // BD corrupta: la apartamos y empezamos limpia, sin cerrar la app.
        const broken = `${this.file}.corrupt-${Date.now()}`;
        fs.renameSync(this.file, broken);
        console.error('[db] BD corrupta, movida a', broken, err);
        this.db = new this.SQL.Database();
        needsFlush = true;
      }
    } else {
      this.db = new this.SQL.Database();
    }
    if (!needsFlush && this.schemaVersion(this.db) < SCHEMA_VERSION) {
      try {
        fs.copyFileSync(this.file, `${this.file}.before-v${SCHEMA_VERSION}`, fs.constants.COPYFILE_EXCL);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      }
    }
    if (this.migrate(this.db, lang) || needsFlush) {
      this.flushNow();
    }
  }

  private schemaVersion(db: Database) {
    const hasMeta = db.exec("SELECT 1 FROM sqlite_master WHERE type='table' AND name='meta'").length > 0;
    return hasMeta ? Number(db.exec("SELECT value FROM meta WHERE key='schema'")[0]?.values[0]?.[0] ?? 0) : 0;
  }

  private migrate(db: Database, lang: Language): boolean {
    db.exec('BEGIN');
    try {
      db.exec(SCHEMA);
      const version = this.schemaVersion(db);
      if (version > SCHEMA_VERSION) throw new Error(t('dbNewerSchema', lang));
      const columns = db.exec('PRAGMA table_info(usage)')[0].values.map((column) => column[1]);
      if (!columns.includes('origin')) db.exec("ALTER TABLE usage ADD COLUMN origin TEXT DEFAULT 'manual'");
      if (!columns.includes('job_name')) db.exec("ALTER TABLE usage ADD COLUMN job_name TEXT DEFAULT ''");
      if (version !== SCHEMA_VERSION) {
        db.run('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)', ['schema', String(SCHEMA_VERSION)]);
      }
      db.exec('COMMIT');
      return version !== SCHEMA_VERSION || !columns.includes('origin') || !columns.includes('job_name');
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  // ---------- persistencia ----------
  private scheduleFlush() {
    if (this.flushTimer) clearTimeout(this.flushTimer);
    this.flushTimer = setTimeout(() => this.flushNow(), 150);
  }

  flushNow() {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
    const data = this.db.export();
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, Buffer.from(data));
    fs.renameSync(tmp, this.file);
  }

  private tx(fn: () => void) {
    this.db.exec('BEGIN');
    try {
      fn();
      this.db.exec('COMMIT');
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
    this.scheduleFlush();
  }

  private all<T>(sql: string, params: (string | number)[] = []): T[] {
    const stmt = this.db.prepare(sql);
    stmt.bind(params);
    const out: T[] = [];
    while (stmt.step()) out.push(stmt.getAsObject() as T);
    stmt.free();
    return out;
  }

  // ---------- lectura ----------
  getSettings(): Partial<Settings> {
    const settings: Partial<Settings> = {};
    for (const s of this.all<{ key: string; value: string }>('SELECT key, value FROM settings')) {
      try {
        (settings as Record<string, unknown>)[s.key] = JSON.parse(s.value);
      } catch {
        /* ignorar valor corrupto */
      }
    }
    return settings;
  }

  countUnreviewedGcodeJobs(): number {
    const rows = this.all<{ cnt: number }>(`
      SELECT COUNT(*) AS cnt
      FROM gcode_jobs
      WHERE json_valid(data) = 1
        AND COALESCE(json_extract(data, '$.status'), 'unreviewed') = 'unreviewed'
        AND NOT (
          json_extract(data, '$.totalLayersCount') = 0
          AND json_extract(data, '$.printTimeSeconds') = 0
          AND COALESCE(json_extract(data, '$.thumbnailSmallPath'), '') = ''
        )
    `);
    return Number(rows[0]?.cnt ?? 0);
  }

  load(includeHidden = false): DbSnapshot {
    const rolls = this.all<{ data: string }>('SELECT data FROM rolls').map((r) => JSON.parse(r.data) as Roll);
    const usage = this.all<{ id: string; roll_id: string; grams: number; at: string; note: string; origin?: string; job_name?: string }>(
      'SELECT id, roll_id, grams, at, note, origin, job_name FROM usage ORDER BY at ASC',
    ).map((u) => ({
      id: u.id,
      rollId: u.roll_id,
      grams: u.grams,
      at: u.at,
      note: u.note,
      origin: (u.origin as 'manual' | 'gcode') || 'manual',
      jobName: u.job_name || undefined,
    }));
    const shopping = this.all<{ data: string }>('SELECT data FROM shopping').map(
      (r) => JSON.parse(r.data) as ShoppingItem,
    );
    const orders = this.all<{ data: string }>('SELECT data FROM orders').map(
      (r) => JSON.parse(r.data) as ProductOrder,
    );
    const gcodeJobs = this.all<{ data: string }>('SELECT data FROM gcode_jobs')
      .map((r) => JSON.parse(r.data) as GcodeJob)
      .filter((j) => includeHidden || !(j.totalLayersCount === 0 && j.printTimeSeconds === 0 && !j.thumbnailSmallPath));
    const settings = this.getSettings();
    return { rolls, usage, shopping, orders, gcodeJobs, settings };
  }

  // ---------- escritura ----------
  private putRoll(roll: Roll) {
    this.db.run('INSERT OR REPLACE INTO rolls(id, data, updated_at) VALUES (?,?,?)', [
      roll.id,
      JSON.stringify(roll),
      roll.updatedAt,
    ]);
  }

  private putUsage(u: UsageEntry) {
    this.db.run('INSERT OR REPLACE INTO usage(id, roll_id, grams, at, note, origin, job_name) VALUES (?,?,?,?,?,?,?)', [
      u.id,
      u.rollId,
      u.grams,
      u.at,
      u.note ?? '',
      u.origin ?? 'manual',
      u.jobName ?? '',
    ]);
  }

  upsertRoll(roll: Roll) {
    this.tx(() => this.putRoll(roll));
  }

  upsertRolls(rolls: Roll[]) {
    this.tx(() => rolls.forEach((r) => this.putRoll(r)));
  }

  deleteRoll(id: string): UsageEntry[] {
    const removed = this.all<{ id: string; roll_id: string; grams: number; at: string; note: string }>(
      'SELECT id, roll_id, grams, at, note FROM usage WHERE roll_id = ?',
      [id],
    ).map((u) => ({ id: u.id, rollId: u.roll_id, grams: u.grams, at: u.at, note: u.note }));
    this.tx(() => {
      this.db.run('DELETE FROM rolls WHERE id = ?', [id]);
      this.db.run('DELETE FROM usage WHERE roll_id = ?', [id]);
    });
    return removed;
  }

  restoreRoll(roll: Roll, usage: UsageEntry[]) {
    this.tx(() => {
      this.putRoll(roll);
      usage.forEach((u) => this.putUsage(u));
    });
  }

  logUsage(entry: UsageEntry, roll: Roll) {
    this.tx(() => {
      this.putUsage(entry);
      this.putRoll(roll);
    });
  }

  deleteUsage(id: string, roll: Roll) {
    this.tx(() => {
      this.db.run('DELETE FROM usage WHERE id = ?', [id]);
      this.putRoll(roll);
    });
  }

  upsertShopping(item: ShoppingItem) {
    this.tx(() => this.db.run('INSERT OR REPLACE INTO shopping(id, data) VALUES (?,?)', [item.id, JSON.stringify(item)]));
  }

  deleteShopping(id: string) {
    this.tx(() => this.db.run('DELETE FROM shopping WHERE id = ?', [id]));
  }

  receiveOrder(id: string, roll: Roll): boolean {
    let received = false;
    this.tx(() => {
      const row = this.all<{data: string}>('SELECT data FROM orders WHERE id = ?', [id])[0];
      if (!row) return;
      const order: ProductOrder = JSON.parse(row.data);
      if (order.received) return;
      this.db.run('INSERT INTO rolls(id,data,updated_at) VALUES (?,?,?)', [roll.id, JSON.stringify(roll), roll.updatedAt]);
      this.db.run('UPDATE orders SET data = ? WHERE id = ?', [JSON.stringify({ ...order, received: true }), id]);
      received = true;
    });
    return received;
  }

  upsertOrder(order: ProductOrder) {
    this.tx(() => this.db.run('INSERT OR REPLACE INTO orders(id, data) VALUES (?,?)', [order.id, JSON.stringify(order)]));
  }

  deleteOrder(id: string) {
    this.tx(() => this.db.run('DELETE FROM orders WHERE id = ?', [id]));
  }

  upsertGcodeJob(job: GcodeJob) {
    this.tx(() => this.db.run('INSERT OR REPLACE INTO gcode_jobs(id, data) VALUES (?,?)', [job.id, JSON.stringify(job)]));
  }

  deleteGcodeJob(id: string) {
    this.tx(() => this.db.run('DELETE FROM gcode_jobs WHERE id = ?', [id]));
  }

  setSetting(key: string, value: unknown) {
    this.tx(() => this.db.run('INSERT OR REPLACE INTO settings(key, value) VALUES (?,?)', [key, JSON.stringify(value)]));
  }

  getSliceJob(id: string): SliceJob | undefined {
    const row = this.all<{ data: string }>('SELECT data FROM project_jobs WHERE id = ?', [id])[0];
    return row ? JSON.parse(row.data) as SliceJob : undefined;
  }

  listOpportunities(): Opportunity[] {
    return this.all<{ data: string }>('SELECT data FROM research_opportunities ORDER BY week DESC, id LIMIT 150')
      .map(({ data }) => JSON.parse(data) as Opportunity);
  }

  getOpportunity(key: string): Opportunity | undefined {
    const row = this.all<{ data: string }>('SELECT data FROM research_opportunities WHERE id = ?', [key])[0];
    return row ? JSON.parse(row.data) as Opportunity : undefined;
  }

  importOpportunities(recommendations: OpportunityRecommendation[]): number {
    const fresh = recommendations.filter((item) => !this.getOpportunity(`${item.week}_${item.id}`));
    if (!fresh.length) return 0;
    this.tx(() => {
      for (const item of fresh) {
        const key = `${item.week}_${item.id}`;
        const card: Opportunity = { ...item, key, review: 'pending', model: null, listing: null };
        this.db.run('INSERT OR IGNORE INTO research_opportunities(id,week,data) VALUES (?,?,?)', [key, item.week, JSON.stringify(card)]);
      }
    });
    return fresh.length;
  }

  saveOpportunity(card: Opportunity) {
    this.tx(() => this.db.run('UPDATE research_opportunities SET data = ? WHERE id = ?', [JSON.stringify(card), card.key]));
    this.flushNow();
  }

  listSliceJobs(): SliceJob[] {
    return this.all<{ data: string }>('SELECT data FROM project_jobs ORDER BY created_at DESC, id DESC LIMIT 100')
      .map((row) => JSON.parse(row.data) as SliceJob);
  }

  saveSliceJob(job: SliceJob) {
    this.tx(() => {
      this.db.run('INSERT OR IGNORE INTO projects(id, name) VALUES (?,?)', [job.projectId, job.name]);
      this.db.run(
        'INSERT INTO project_jobs(id, project_id, created_at, data) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
        [job.jobId, job.projectId, job.createdAt, JSON.stringify(job)],
      );
    });
    this.flushNow();
  }

  interruptSliceJobs() {
    const transition = this.db.prepare(
      `UPDATE project_jobs
        SET data = json_set(data, '$.status', 'interrupted', '$.stage', NULL, '$.updatedAt', ?)
        WHERE json_extract(data, '$.status') IN ('queued', 'running', 'canceling')`,
    );
    transition.run([new Date().toISOString()]);
    transition.free();
    if (this.db.getRowsModified()) this.flushNow();
  }

  changeDemo(change: DemoChange): DbSnapshot {
    this.tx(() => {
      const data = this.load(true);
      const hasProjects = this.db.exec(
        'SELECT 1 FROM projects UNION ALL SELECT 1 FROM project_jobs UNION ALL SELECT 1 FROM research_opportunities LIMIT 1',
      ).length > 0;
      if (change.action === 'auto' && hasProjects) data.settings.seeded = true;
      const rows = demoChanges(data, change);
      if (change.action === 'clear') {
        for (const u of rows.usage) this.db.run('DELETE FROM usage WHERE id = ?', [u.id]);
        for (const r of rows.rolls) this.db.run('DELETE FROM rolls WHERE id = ?', [r.id]);
        for (const j of rows.gcodeJobs) this.db.run('DELETE FROM gcode_jobs WHERE id = ?', [j.id]);
      } else {
        for (const r of rows.rolls) {
          this.db.run('INSERT INTO rolls(id,data,updated_at) VALUES (?,?,?)', [r.id, JSON.stringify(r), r.updatedAt]);
        }
        for (const u of rows.usage) this.putUsage(u);
        for (const j of rows.gcodeJobs) {
          this.db.run('INSERT INTO gcode_jobs(id,data) VALUES (?,?)', [j.id, JSON.stringify(j)]);
        }
      }
      this.db.run("INSERT OR REPLACE INTO settings(key,value) VALUES ('seeded','true')");
    });
    return this.load();
  }

  replaceAll(data: Omit<DbSnapshot, 'settings'>) {
    this.tx(() => {
      this.db.run('DELETE FROM rolls');
      this.db.run('DELETE FROM usage');
      this.db.run('DELETE FROM shopping');
      this.db.run('DELETE FROM orders');
      this.db.run('DELETE FROM gcode_jobs');
      data.rolls.forEach((r) => this.putRoll(r));
      data.usage.forEach((u) => this.putUsage(u));
      data.shopping.forEach((s) => this.db.run('INSERT OR REPLACE INTO shopping(id, data) VALUES (?,?)', [s.id, JSON.stringify(s)]));
      (data.orders || []).forEach((o) => this.db.run('INSERT OR REPLACE INTO orders(id, data) VALUES (?,?)', [o.id, JSON.stringify(o)]));
      (data.gcodeJobs || []).forEach((g) => this.db.run('INSERT OR REPLACE INTO gcode_jobs(id, data) VALUES (?,?)', [g.id, JSON.stringify(g)]));
    });
  }

  // ---------- backup ----------
  backupTo(target: string) {
    this.flushNow();
    fs.copyFileSync(this.file, target);
  }

  /** Valida un archivo de backup y, si es correcto, sustituye la BD actual. */
  restoreFrom(source: string, lang: Language = 'es') {
    const buf = fs.readFileSync(source);
    let candidate: Database;
    try {
      candidate = new this.SQL.Database(buf);
      const tables = candidate
        .exec("SELECT name FROM sqlite_master WHERE type='table'")[0]
        ?.values.map((v) => String(v[0])) ?? [];
      for (const table of ['rolls', 'usage', 'settings']) {
        if (!tables.includes(table)) throw new Error(t('dbTableMissing', lang, { table }));
      }
      this.migrate(candidate, lang);
    } catch (e) {
      throw new Error(t('dbInvalidBackup', lang, { reason: (e as Error).message }));
    }
    // Guardamos copia de seguridad de lo actual antes de sustituir.
    this.flushNow();
    fs.copyFileSync(this.file, `${this.file}.before-restore`);
    this.db.close();
    this.db = candidate;
    this.flushNow();
  }
}
