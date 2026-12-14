import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import initSqlJs from 'sql.js';
import { FilotecaDb } from '../../electron/db.ts';

const require = createRequire(import.meta.url);

const V2_SCHEMA = `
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
`;

async function createV2DatabaseFile(filePath) {
  const wasmPath = require.resolve('sql.js/dist/sql-wasm.wasm');
  const wasmBinary = fs.readFileSync(wasmPath);
  const SQL = await initSqlJs({
    wasmBinary: wasmBinary.buffer.slice(wasmBinary.byteOffset, wasmBinary.byteOffset + wasmBinary.byteLength),
  });
  const db = new SQL.Database();
  db.exec(V2_SCHEMA);
  db.run('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)', ['schema', '2']);

  const sampleRoll = {
    id: 'roll-v2-1',
    brand: 'Anycubic',
    material: 'PLA+',
    finish: 'matte',
    colorName: 'Negro carbón',
    colorHex: '#1f2023',
    diameter: 1.75,
    initialWeight: 1000,
    remainingWeight: 640,
    price: 89900,
    purchaseDate: '2026-09-10',
    location: 'Estante A1',
    nozzleTemp: { min: 200, max: 220 },
    bedTemp: { min: 55, max: 65 },
    notes: 'Bobina de prueba v2.0.0',
    status: 'in_use',
    updatedAt: '2026-10-01T10:00:00.000Z',
  };
  db.run('INSERT INTO rolls(id,data,updated_at) VALUES (?,?,?)', [
    sampleRoll.id,
    JSON.stringify(sampleRoll),
    '2026-10-01T10:00:00.000Z',
  ]);
  db.run('INSERT INTO usage(id,roll_id,grams,at,note,origin,job_name) VALUES (?,?,?,?,?,?,?)', [
    'use-v2-1',
    sampleRoll.id,
    360,
    '2026-10-02T14:00:00.000Z',
    'Impresión: Soporte V2',
    'gcode',
    'Soporte V2',
  ]);
  db.run('INSERT INTO shopping(id,data) VALUES (?,?)', [
    'shop-v2-1',
    JSON.stringify({
      id: 'shop-v2-1',
      label: 'PETG Azul',
      material: 'PETG',
      brand: 'Sunlu',
      colorHex: '#2255b4',
      qty: 2,
      done: false,
      createdAt: '2026-10-02T15:00:00.000Z',
      sourceRollId: null,
    }),
  ]);
  db.run('INSERT INTO orders(id,data) VALUES (?,?)', [
    'ord-v2-1',
    JSON.stringify({
      id: 'ord-v2-1',
      productKey: 'anycubic:::pla+:::negro carbón',
      brand: 'Anycubic',
      material: 'PLA+',
      colorName: 'Negro carbón',
      colorHex: '#1f2023',
      orderedAt: '2026-10-03T10:00:00.000Z',
      expectedArrival: '2026-10-09T10:00:00.000Z',
      received: false,
    }),
  ]);
  db.run('INSERT INTO gcode_jobs(id,data) VALUES (?,?)', [
    'job-v2-1',
    JSON.stringify({
      id: 'job-v2-1',
      filename: 'plate_1.gcode',
      filepath: 'C:/tmp/plate_1.gcode',
      fileHash: 'hash-v2-1',
      plateIndex: 1,
      sessionKey: 'sess_1',
      jobName: 'Placa 1 · 2026-10-05',
      modelNames: [],
      slicedAt: '2026-10-05T10:00:00.000Z',
      printTimeSeconds: 3600,
      colorChangesCount: 0,
      totalLayersCount: 120,
      status: 'unreviewed',
      manualReviewRequired: false,
      filaments: [],
      totalGrams: 42.5,
      createdAt: '2026-10-05T10:00:00.000Z',
    }),
  ]);
  db.run('INSERT INTO settings(key,value) VALUES (?,?)', ['language', JSON.stringify('es')]);
  db.run('INSERT INTO settings(key,value) VALUES (?,?)', ['currency', JSON.stringify('COP')]);
  db.run('INSERT INTO settings(key,value) VALUES (?,?)', ['theme', JSON.stringify('dark')]);

  fs.writeFileSync(filePath, Buffer.from(db.export()));
  db.close();
  return SQL;
}

async function readSchemaVersion(SQL, filePath) {
  const db = new SQL.Database(fs.readFileSync(filePath));
  const val = Number(db.exec("SELECT value FROM meta WHERE key='schema'")[0]?.values[0]?.[0] ?? 0);
  db.close();
  return val;
}

async function main() {
  console.log('🧪 Corriendo suite de migración, respaldo y rollback (v2.0.0 ↔ v2.1.0)...\n');
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'filoteca-mig-'));

  try {
    // 1. Migración v2.0.0 (schema 2) -> v2.1.0 (schema 4) con respaldo previo
    console.log('▶ Caso 1: Migración v2.0.0 -> v2.1.0 y preservación de datos...');
    const dir1 = path.join(tmpRoot, 'upgrade');
    fs.mkdirSync(dir1, { recursive: true });
    const dbFile1 = path.join(dir1, 'filoteca.db');
    const SQL = await createV2DatabaseFile(dbFile1);

    const backupV2Copy = path.join(tmpRoot, 'backup-v2.0.0.db');
    fs.copyFileSync(dbFile1, backupV2Copy);

    const db1 = new FilotecaDb(dir1);
    await db1.init();

    const preBackup = `${dbFile1}.before-v4`;
    assert(fs.existsSync(preBackup), 'Debe existir filoteca.db.before-v4 antes de migrar');
    assert.equal(await readSchemaVersion(SQL, preBackup), 2, 'El respaldo previo debe conservar schema=2');
    assert.equal(await readSchemaVersion(SQL, dbFile1), 4, 'La BD migrada debe quedar en schema=4');

    const snap = db1.load();
    assert.equal(snap.rolls.length, 1);
    assert.equal(snap.rolls[0].colorName, 'Negro carbón');
    assert.equal(snap.rolls[0].remainingWeight, 640);
    assert.equal(snap.usage.length, 1);
    assert.equal(snap.usage[0].grams, 360);
    assert.equal(snap.shopping.length, 1);
    assert.equal(snap.orders.length, 1);
    assert.equal(snap.gcodeJobs.length, 1);
    assert.equal(snap.settings.language, 'es');
    assert.equal(snap.settings.currency, 'COP');
    assert.equal(snap.settings.theme, 'dark');

    // Reapertura idempotente: no debe sobrescribir .before-v4
    const preBackupMtime = fs.statSync(preBackup).mtimeMs;
    const db1Again = new FilotecaDb(dir1);
    await db1Again.init();
    assert.equal(fs.statSync(preBackup).mtimeMs, preBackupMtime, '.before-v4 no debe sobrescribirse al reabrir');
    console.log('  ✓ Migración v2 -> v4, .before-v4 e idempotencia verificados.');

    // 2. Rollback limpio a v2.0.0 desde filoteca.db.before-v4
    console.log('▶ Caso 2: Rollback a v2.0.0 usando filoteca.db.before-v4...');
    const rollbackDir = path.join(tmpRoot, 'rollback');
    fs.mkdirSync(rollbackDir, { recursive: true });
    const rollbackFile = path.join(rollbackDir, 'filoteca.db');
    fs.copyFileSync(preBackup, rollbackFile);
    assert.equal(await readSchemaVersion(SQL, rollbackFile), 2);
    const rawRollback = new SQL.Database(fs.readFileSync(rollbackFile));
    const rollCount = Number(rawRollback.exec('SELECT count(*) FROM rolls')[0].values[0][0]);
    rawRollback.close();
    assert.equal(rollCount, 1, 'El rollback debe conservar los rollos originales de v2.0.0');
    console.log('  ✓ Rollback limpio a v2.0.0 verificado.');

    // 3. Restaurar un backup de v2.0.0 dentro de v2.1.0 + rechazo de backup inválido / futuro
    console.log('▶ Caso 3: Restaurar backup v2.0.0 en v2.1.0 y rechazo de archivos inválidos/futuros...');
    db1Again.upsertRoll({ ...snap.rolls[0], id: 'roll-v21-extra', colorName: 'Temporal 2.1' });
    assert.equal(db1Again.load().rolls.length, 2);

    // Rechazar archivo corrupto sin dañar la BD actual
    const junkFile = path.join(tmpRoot, 'junk.db');
    fs.writeFileSync(junkFile, 'esto no es sqlite');
    assert.throws(() => db1Again.restoreFrom(junkFile), /copia de seguridad válida/i);
    assert.equal(db1Again.load().rolls.length, 2, 'Un backup corrupto no debe alterar la BD activa');

    // Rechazar BD de una versión futura (schema=99)
    const futureFile = path.join(tmpRoot, 'future.db');
    const futureDb = new SQL.Database(fs.readFileSync(dbFile1));
    futureDb.run('INSERT OR REPLACE INTO meta(key,value) VALUES (?,?)', ['schema', '99']);
    fs.writeFileSync(futureFile, Buffer.from(futureDb.export()));
    futureDb.close();
    assert.throws(() => db1Again.restoreFrom(futureFile), /versión más reciente/i);
    assert.equal(db1Again.load().rolls.length, 2, 'Un backup de versión futura no debe alterar la BD activa');

    // Restaurar backup válido de v2.0.0 -> crea .before-restore y migra a schema=4
    db1Again.restoreFrom(backupV2Copy);
    assert(fs.existsSync(`${dbFile1}.before-restore`), 'Debe crear filoteca.db.before-restore antes de restaurar');
    assert.equal(await readSchemaVersion(SQL, dbFile1), 4, 'Backup v2.0.0 restaurado debe migrarse a schema=4');
    assert.equal(db1Again.load().rolls.length, 1);
    assert.equal(db1Again.load().rolls[0].id, 'roll-v2-1');
    console.log('  ✓ Restauración de backup v2.0.0, .before-restore y guardas de rechazo verificados.');

    // 4. Recuperación ante interrupción / archivo filoteca.db corrupto en arranque
    console.log('▶ Caso 4: Recuperación ante interrupción o archivo filoteca.db corrupto...');
    const corruptDir = path.join(tmpRoot, 'corrupt');
    fs.mkdirSync(corruptDir, { recursive: true });
    fs.writeFileSync(path.join(corruptDir, 'filoteca.db'), Buffer.from('corrupted-half-written-bytes'));
    const dbCorrupt = new FilotecaDb(corruptDir);
    await dbCorrupt.init();
    const filesInCorrupt = fs.readdirSync(corruptDir);
    assert(
      filesInCorrupt.some((f) => f.startsWith('filoteca.db.corrupt-')),
      'La BD corrupta debe apartarse como filoteca.db.corrupt-*',
    );
    assert.equal(dbCorrupt.load().rolls.length, 0);
    console.log('  ✓ Recuperación segura ante BD corrupta verificada.');

    console.log('\n🎉 ¡TODAS LAS PRUEBAS DE MIGRACIÓN Y ROLLBACK (v2.0.0 ↔ v2.1.0) PASARON EXITOSAMENTE!\n');
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error('❌ Falló la suite de migración:', err);
  process.exit(1);
});
