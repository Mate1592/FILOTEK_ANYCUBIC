import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { setTimeout as pause } from 'node:timers/promises';
import { _electron as electron } from 'playwright-core';

const [original, jobId, executable] = process.argv.slice(2);
if (!original || !jobId) throw new Error('Uso: node scripts/test-slice-profile-retry.mjs <carpeta de datos> <ID del trabajo fallido> [Filoteca.exe]');
const parent = await fs.realpath(os.tmpdir());
const temp = await fs.mkdtemp(path.join(parent, 'filoteca-profile-retry-'));
await fs.copyFile(path.join(original, 'filoteca.db'), path.join(temp, 'filoteca.db'));
const { FilotecaDb } = createRequire(import.meta.url)('../dist-electron/electron/db.js');
const db = new FilotecaDb(temp);
await db.init();
const previous = db.getSliceJob(jobId);
assert.equal(previous?.status, 'failed');
const savedStl = previous.artifacts.find(({ kind }) => kind === 'stl')?.path;
assert(savedStl);
await fs.mkdir(path.dirname(path.join(temp, 'projects', savedStl)), { recursive: true });
await fs.copyFile(path.join(original, 'projects', savedStl), path.join(temp, 'projects', savedStl));

let app;
let passed = false;
try {
  app = await electron.launch({
    ...(executable ? { executablePath: path.resolve(executable), args: [] } : { args: ['.'] }),
    env: { ...process.env, FILOTECA_USERDATA: temp, FILOTECA_RESEARCH_DIR: path.join(temp, 'research') },
    timeout: 30_000,
  });
  const page = await app.firstWindow();
  await page.getByTestId('tab-opportunities').waitFor();
  await page.getByTestId('tab-tools').click();
  await page.getByTestId('tools-tab-slice').click();
  await page.getByRole('button', { name: 'Usar perfil base' }).click({ timeout: 15_000 });
  await page.getByText('Revisa los perfiles cargados y pulsa Laminar.').waitFor({ timeout: 25_000 });
  const stock = 'Anycubic Kobra X 0.4 nozzle';
  assert.equal(await page.getByLabel('Perfil de impresora').inputValue(), stock);
  assert.equal(await page.getByLabel('Perfil de proceso').inputValue(), 'PLACAS');
  assert.equal(await page.getByLabel('Perfil de filamento').inputValue(), previous.request.filamentPreset);

  await page.getByRole('button', { name: 'Laminar', exact: true }).click();
  const deadline = Date.now() + 60_000;
  let retry;
  while (Date.now() < deadline) {
    retry = await page.evaluate(async (id) => {
      const reply = await window.filoteca.slicing.list();
      return reply.ok ? reply.data.find((job) => job.jobId !== id) : null;
    }, jobId);
    if (retry && !['queued', 'running', 'canceling'].includes(retry.status)) break;
    await pause(300);
  }
  assert.equal(retry?.status, 'succeeded', retry?.error);
  assert.equal(retry.projectId, previous.projectId);
  assert.equal(retry.name, previous.name);
  assert.equal(retry.slicing.printerPreset, stock);
  assert.equal(retry.slicing.processPreset, 'PLACAS');
  assert.equal(retry.slicing.filamentPreset, previous.request.filamentPreset);
  assert.equal(retry.estimates.timeSeconds, 7562);
  assert.equal(retry.estimates.totalGrams, 75.5);
  assert.equal(retry.validation.find(({ check }) => check === 'mesh_closed')?.result, 'failed');
  await page.getByRole('img', { name: 'Vista previa de las trayectorias' }).waitFor();
  console.log('Reintento desde historial verificado:', retry.slicing.printerPreset, retry.slicing.processPreset,
    retry.estimates.timeSeconds, 's', retry.estimates.totalGrams, 'g');
  passed = true;
} finally {
  await app?.close().catch(() => {});
  if (passed) {
    const target = await fs.realpath(temp);
    if (path.dirname(target) === parent && path.basename(target).startsWith('filoteca-profile-retry-')) {
      await fs.rm(target, { recursive: true, force: true, maxRetries: 3 });
    }
  } else console.log('Datos aislados de diagnóstico:', temp);
}
