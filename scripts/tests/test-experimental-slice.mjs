import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { setTimeout as pause } from 'node:timers/promises';
import { _electron as electron } from 'playwright-core';

const [fixture, database, executable] = process.argv.slice(2);
if (!fixture || !database) {
  throw new Error('Uso: node scripts/test-experimental-slice.mjs <organizador.stl> <base-v2.db> [Filoteca.exe desempaquetado]');
}

const userData = await fs.mkdtemp(path.join(os.tmpdir(), 'filoteca-experimental-e2e-'));
await fs.copyFile(path.resolve(database), path.join(userData, 'filoteca.db'));
console.log('Datos aislados de prueba:', userData);

const printer = 'Anycubic Kobra X 0.4 nozzle';
const processPreset = '0.20mm Standard @Anycubic Kobra X 0.4 nozzle';
const filament = 'Anycubic PLA @Anycubic Kobra X 0.4 nozzle';
const isBusy = ['queued', 'running', 'canceling'];

async function launch() {
  return electron.launch({
    ...(executable ? { executablePath: path.resolve(executable), args: [] } : { args: ['.'] }),
    env: { ...process.env, FILOTECA_USERDATA: userData, FILOTECA_RESEARCH_DIR: path.join(userData, 'research') },
    timeout: 30_000,
  });
}

async function openTool(page) {
  await page.getByTestId('tab-tools').click();
  await page.getByTestId('tools-tab-slice').click();
}

let app;
let passed = false;
try {
  app = await launch();
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, path.resolve(fixture));
  const page = await app.firstWindow();
  await page.getByTestId('tab-tools').waitFor();
  const before = await page.evaluate(async () => {
    const api = window.filoteca;
    const data = (await api.db.load()).data;
    await api.db.setSetting('companionModeEnabled', false);
    await api.db.setSetting('currency', 'COP');
    await api.db.setSetting('workshopPrefs', { printerWattage: 150, electricityRatePerKwh: 850 });
    return { rolls: data.rolls, usage: data.usage };
  });
  await openTool(page);
  await page.getByRole('button', { name: /Conectar Anycubic MCP|Connect to Anycubic MCP/ }).click();
  await page.waitForFunction((name) => Array.from(document.querySelectorAll('option')).some((item) => item.value === name), printer);
  await page.getByRole('button', { name: /Seleccionar STL|Select STL/ }).click();
  await page.getByLabel(/Perfil de impresora|Printer preset/).selectOption(printer);
  await page.getByLabel(/Perfil de proceso|Process preset/).selectOption(processPreset, { timeout: 20_000 });
  await page.getByLabel(/Perfil de filamento|Filament preset/).selectOption(filament);
  const pricedRoll = before.rolls.find((roll) => roll.material === 'PLA' && roll.initialWeight > 0 && roll.price > 0);
  if (pricedRoll) await page.getByLabel(/Bobina para el cálculo|Spool for estimate/).selectOption(pricedRoll.id);
  await page.getByRole('button', { name: /^(Laminar|Slice)$/ }).click();
  const deadline = Date.now() + 200_000;
  let completed;
  while (Date.now() < deadline) {
    completed = await page.evaluate(async () => (await window.filoteca.slicing.list()).data[0]);
    if (completed && !isBusy.includes(completed.status)) break;
    await pause(500);
  }
  assert(completed, 'El trabajo no quedó registrado.');
  assert.equal(completed.status, 'succeeded', completed.error);
  assert.equal(completed.estimates.timeSeconds, 1296);
  assert.equal(completed.estimates.totalGrams, 11.34);
  await page.getByText(/1[.,]?296 s/).waitFor();
  assert.equal(completed.cad.dimensionsMm.x, 60);
  if (pricedRoll) assert(completed.estimates.cost?.total > 0);
  for (const artifact of completed.artifacts) {
    assert(!path.isAbsolute(artifact.path));
    assert((await fs.stat(path.join(userData, 'projects', artifact.path))).size > 0);
  }
  await page.getByRole('img', { name: /Vista previa de las trayectorias|Toolpath preview/ }).waitFor();
  await page.screenshot({ path: path.join(userData, 'slice-result.png') });
  assert.deepEqual(await fs.readFile(path.join(userData, 'filoteca.db.before-v4')), await fs.readFile(database));
  await app.close();
  app = await launch();
  const reopened = await app.firstWindow();
  await openTool(reopened);
  await reopened.getByRole('img', { name: /Vista previa de las trayectorias|Toolpath preview/ }).waitFor();
  const after = await reopened.evaluate(async () => {
    const api = window.filoteca;
    const data = (await api.db.load()).data;
    return { job: (await api.slicing.list()).data[0], rolls: data.rolls, usage: data.usage };
  });
  assert.deepEqual(after.job, completed);
  assert.deepEqual(after.rolls, before.rolls);
  assert.deepEqual(after.usage, before.usage);
  console.log('Laminado y reapertura verificados:', completed.estimates, completed.software);

  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, path.resolve(fixture));
  const nextId = await reopened.evaluate(async (profiles) => {
    const slicing = window.filoteca.slicing;
    const model = await slicing.chooseModel();
    const result = await slicing.start({ ...profiles, projectId: model.data.projectId, rollId: null });
    if (!result.ok) throw new Error(result.error);
    return result.data;
  }, { printerPreset: printer, processPreset, filamentPreset: filament });
  async function waitForJob(predicate, limit) {
    const end = Date.now() + limit;
    while (Date.now() < end) {
      const job = await reopened.evaluate(async (id) => (await window.filoteca.slicing.list()).data.find((entry) => entry.jobId === id), nextId);
      if (job && predicate(job)) return job;
      await pause(40);
    }
    throw new Error('El trabajo no llegó al estado esperado.');
  }
  await waitForJob((job) => job.stage === 'slice' || !isBusy.includes(job.status), 25_000);
  const cancellation = await reopened.evaluate((id) => window.filoteca.slicing.cancel(id), nextId);
  assert(cancellation.ok, cancellation.error);
  const canceled = await waitForJob((job) => !isBusy.includes(job.status), 15_000);
  assert.equal(canceled.status, 'canceled', canceled.error);
  assert.equal(canceled.estimates, null);

  const brokenMcp = path.join(userData, 'anycubic-slicer-mcp.exe');
  await fs.writeFile(brokenMcp, '');
  await app.evaluate(({ dialog }, file) => {
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [file] });
  }, brokenMcp);
  const offline = await reopened.evaluate(async () => {
    const api = window.filoteca;
    const configured = await api.slicing.chooseExecutable();
    return { configured, connection: await api.slicing.connection(), inventory: (await api.db.load()).data.rolls };
  });
  assert(offline.configured.ok, offline.configured.error);
  assert(!offline.connection.ok);
  assert.deepEqual(offline.inventory, before.rolls);
  console.log('Cancelación del laminado y acceso al inventario con MCP indisponible verificados.');
  passed = true;
} finally {
  await app?.close().catch(() => {});
  if (passed) {
    const parent = await fs.realpath(os.tmpdir());
    const target = await fs.realpath(userData);
    if (path.dirname(target) === parent && path.basename(target).startsWith('filoteca-experimental-e2e-')) {
      await fs.rm(target, { recursive: true, force: true, maxRetries: 3 });
    }
  }
}
