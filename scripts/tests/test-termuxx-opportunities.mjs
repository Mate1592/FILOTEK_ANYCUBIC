import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { _electron as electron } from 'playwright-core';

const [database, executable] = process.argv.slice(2);
if (!database) throw new Error('Uso: node scripts/test-termuxx-opportunities.mjs <base.db> [Filoteca.exe]');
const parent = await fs.realpath(os.tmpdir());
const temp = await fs.mkdtemp(path.join(parent, 'filoteca-termuxx-e2e-'));
const folder = path.join(temp, 'research');
await fs.copyFile(path.resolve(database), path.join(temp, 'filoteca.db'));
await fs.cp(path.resolve('release/experimental/investigacion-semanal'), folder, { recursive: true });
const launch = async () => electron.launch({
  ...(executable ? { executablePath: path.resolve(executable) } : {}),
  args: [...(executable ? [] : ['.']), '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  env: { ...process.env, FILOTECA_USERDATA: temp, FILOTECA_RESEARCH_DIR: folder },
  timeout: 30_000,
});

let app;
let passed = false;
try {
  const start = performance.now();
  app = await launch();
  const page = await app.firstWindow();
  await page.getByTestId('tab-opportunities').waitFor();
  console.log('Navegación visible en', ((performance.now() - start) / 1000).toFixed(1), 's');
  await page.getByRole('heading', { name: 'Oportunidades semanales' }).waitFor({ timeout: 15_000 });
  assert.equal(await page.locator('article').count(), 5);
  const card = page.locator('article').filter({ hasText: 'Organizador de escritorio para 3 cables de 4 mm' });
  await card.getByRole('button', { name: 'Aprobar', exact: true }).click();
  await card.getByText('organizador-cables-3x4.stl · 6/6 vistas', { exact: false }).waitFor({ timeout: 45_000 });
  const snapshot = await page.evaluate(async () => (await window.filoteca.opportunities.list()).data);
  assert.equal(snapshot.items.length, 5);
  const approved = snapshot.items.find((item) => item.review === 'approved');
  assert.equal(approved.listing.imageCount, 6);
  assert.match(approved.listing.description, /Termuxx/);
  const directory = path.join(temp, 'termuxx-listings', approved.key);
  const manifest = JSON.parse(await fs.readFile(path.join(directory, 'publicacion.json'), 'utf8'));
  assert.equal(manifest.brand, 'Termuxx');
  assert.equal(manifest.images.length, 6);
  const fingerprints = await Promise.all(manifest.images.map(async (file) => {
    const png = await fs.readFile(path.join(directory, file));
    assert.equal(png.readUInt32BE(16), 1200);
    assert.equal(png.readUInt32BE(20), 1200);
    return createHash('sha256').update(png).digest('hex');
  }));
  assert.equal(new Set(fingerprints).size, 6);
  const copied = await fs.readFile(path.join(directory, 'modelo.stl'));
  assert.equal(createHash('sha256').update(copied).digest('hex'), approved.preparedStl.sha256);
  await page.getByRole('heading', { name: 'Oportunidades semanales' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: process.env.FILOTECA_TEST_SCREENSHOT ?? path.join(temp, 'oportunidades.png') });

  await app.close();
  app = await launch();
  const reopened = await app.firstWindow();
  await reopened.getByTestId('tab-opportunities').click();
  await reopened.getByText(/6\/6 vistas/).waitFor();
  await reopened.getByRole('button', { name: 'Actualizar', exact: true }).click();
  assert.equal(await reopened.locator('article').count(), 5);
  console.log('Cinco tarjetas, aprobación, marca, estimaciones y seis PNG distintos verificados:', temp);
  passed = true;
} finally {
  await app?.close().catch(() => {});
  if (passed) {
    const target = await fs.realpath(temp);
    if (path.dirname(target) === parent && path.basename(target).startsWith('filoteca-termuxx-e2e-')) {
      await fs.rm(target, { recursive: true, force: true, maxRetries: 3 });
    }
  } else console.log('Datos aislados para diagnóstico:', temp);
}
