import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, installLanguagePack } from '../../src/shared/i18nCatalog.ts';
import { getStatusLabel, getLevelLabel, parsePriceInput, getMaterialLabel } from '../../src/lib/roll.ts';

// Verificar los catálogos y los consumidores reales sin modificar datos persistidos.
const languages = ['es', 'en', 'it', 'pt'];
const catalogs = Object.fromEntries(languages.map(lang => [lang, JSON.parse(readFileSync(new URL(`../src/shared/locales/${lang}.json`, import.meta.url), 'utf8'))]));
const keys = Object.keys(catalogs.es).sort();
const tokens = text => (text.match(/\{\w+\}/g) || []).sort();
assert.ok(keys.length >= 956, 'Faltan claves de F3');
const sealed = {es:'Sellado', en:'Sealed', it:'Sigillata', pt:'Selado'};
const dry = {es:'Seco', en:'Dry', it:'Essiccata', pt:'Seco'};
const empty = {es:'Agotado', en:'Empty', it:'Esaurita', pt:'Esgotado'};
let checked = 0;
try {
  for (const lang of languages) {
    const dict = catalogs[lang];
    assert.deepEqual(Object.keys(dict).sort(), keys);
    for (const key of keys) {
      const value = dict[key];
      assert.equal(typeof value, 'string', `${lang}.${key}`);
      assert.ok(value.trim(), `${lang}.${key}`);
      assert.ok(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffd]/.test(value), `${lang}.${key}`);
      assert.deepEqual(tokens(value), tokens(catalogs.es[key]), `${lang}.${key}`);
      assert.equal(t(key, lang), value);
      checked++;
    }
    assert.equal(getStatusLabel('sealed', lang), sealed[lang]);
    assert.equal(getStatusLabel('dry', lang), dry[lang]);
    assert.equal(getStatusLabel('empty', lang), empty[lang]);
    assert.equal(getLevelLabel('empty', lang), empty[lang]);
    assert.equal(getMaterialLabel('PLA', lang), 'PLA');
    const sample = lang === 'en' ? ['24.99','89,900'] : ['24,99','89.900'];
    for (const [i, price] of sample.entries()) {
      assert.ok(t('editorPriceHint',lang).includes(price));
      assert.equal(parsePriceInput(price, lang), [24.99,89900][i]);
    }
    assert.match(t('settingsSeedDesc', lang), /\b17\b/);
    assert.match(t('shelfLoadSeed', lang), /\b17\b/);
    const override = [1, [[lang,'common_sealed','E8C ✓'], [lang,'editorPreviewMeta','{finish} {rem}/{init} ({pct}%)']]];
    assert.ok(installLanguagePack(override));
    assert.equal(getStatusLabel('sealed',lang),'E8C ✓');
    assert.equal(t('editorPreviewMeta',lang,{finish:'PLA',rem:25,init:100,pct:25}),'PLA 25/100 (25%)');
    assert.equal(installLanguagePack([1,[[lang,'common_sealed','Invalid'],[lang,'common_sealed','Duplicate']]]),false);
    assert.equal(installLanguagePack([1,[[lang,'editorPreviewMeta','{finish} {rem}/{init}']]]),false);
    assert.equal(installLanguagePack([1,[[lang,'common_sealed','\ufffd']]]),false);
    assert.equal(getStatusLabel('sealed',lang),'E8C ✓');
    assert.ok(installLanguagePack([1,[]]));
    assert.equal(getStatusLabel('sealed',lang),sealed[lang]);
    assert.equal(t('editorPreviewMeta',lang),dict.editorPreviewMeta);
  }
  assert.equal(getLevelLabel('ok','it'),'Scorta sufficiente');
  assert.equal(getLevelLabel('critical','it'),'Scorta critica');
  assert.equal(t('quote_quoteTitle','it'),'Preventivo di stampa 3D');
} finally { installLanguagePack([1,[]]); }
console.log(`E8C: ${checked} entradas comprobadas, 4 idiomas, precio, etiquetas, pack válido/inválido/reset; PASS.`);
