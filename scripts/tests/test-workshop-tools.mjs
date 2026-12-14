import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';

import { FINISHES, MATERIALS, STATUSES } from '../../src/shared/types.ts';
import {
  MATERIAL_PRESETS,
  SPOOL_TARE_PRESETS,
  getMaterialPreset,
  getMaterialDensity,
  gramsToCm3,
  cm3ToGrams,
  gramsToMeters,
  metersToGrams,
  estimateNetFromTare,
} from '../../src/lib/filamentMath.ts';
import {
  calculatePrintQuote,
  formatQuoteText,
  formatQuoteHtml,
} from '../../src/lib/printCalculator.ts';
import { TRANSLATIONS, installLanguagePack, t } from '../../src/shared/i18nCatalog.ts';
import {
  getLevelLabel,
  getStatusLabel,
  getFinishLabel,
  getMaterialLabel,
  fmtDate,
  fmtRelative,
  fmtMoney,
  fmtCostPerGram,
  fmtG,
  fmtGRaw,
  fmtNum,
  parsePriceInput,
} from '../../src/lib/roll.ts';
import { formatJobName, parseGcodeSettingsId, parseGcodeText } from '../../src/lib/gcodeParser.ts';
import { jobDisplayName, manualReviewText, slicerBrand, usageDisplayNote } from '../../src/lib/jobDisplayName.ts';
import { extractGcodeText, extractGcodePlatesFrom3mf } from '../../electron/gcode.ts';

console.log('🧪 Corriendo suite de herramientas de taller 3D (filamentMath, printCalculator, multi-slicer, .3mf)...\n');

// -------------------------------------------------------------
// Grupo 1: filamentMath.ts
// -------------------------------------------------------------
console.log('▶ Grupo 1: filamentMath.ts (presets, conversiones y tara)...');
{
  assert.equal(Object.keys(MATERIAL_PRESETS).length, MATERIALS.length, 'Debe cubrir los 12 materiales');
  for (const mat of MATERIALS) {
    const preset = MATERIAL_PRESETS[mat];
    assert(preset, `Falta preset para ${mat}`);
    assert(preset.densityGcm3 > 0.8 && preset.densityGcm3 < 2.0, `Densidad inválida para ${mat}`);
    assert(preset.nozzleTempRange[0] < preset.nozzleTempRange[1], `Rango boquilla inválido en ${mat}`);
    assert(preset.bedTempRange[0] <= preset.bedTempRange[1], `Rango cama inválido en ${mat}`);
    assert(preset.dryingTempC > 0 && preset.dryingHours > 0, `Datos de secado inválidos en ${mat}`);
    assert(
      preset.notes.es && preset.notes.en && preset.notes.pt && preset.notes.it,
      `Faltan notas ES/EN/PT/IT en ${mat}`,
    );
  }

  assert.equal(getMaterialPreset('  petg ').material, 'PETG');
  assert.equal(getMaterialPreset('PA12').material, 'Nylon');
  assert.equal(getMaterialPreset('PA6-CF').material, 'Nylon');
  assert.equal(getMaterialPreset('PA12-GF').material, 'Nylon');
  assert.equal(getMaterialPreset('CF PLA').material, 'PLA-CF');
  assert.equal(getMaterialPreset('desconocido_xyz').material, 'Otro');
  assert.equal(getMaterialDensity('ABS'), 1.04);
  assert.equal(getMaterialDensity('PLA-CF'), 1.29);

  // Conversión de ida y vuelta con diámetros de 1,75 mm y 2,85 mm
  const m175 = gramsToMeters(1000, 1.75, 1.24);
  assert(Math.abs(m175 - 335.28) < 0.2, `1000g PLA 1.75mm esperado ~335.28m, obtenido ${m175}`);
  assert(Math.abs(metersToGrams(m175, 1.75, 1.24) - 1000) < 1e-6);

  const m285 = gramsToMeters(1000, 2.85, 1.24);
  assert(Math.abs(m285 - 126.42) < 0.2, `1000g PLA 2.85mm esperado ~126.42m, obtenido ${m285}`);
  assert(Math.abs(metersToGrams(m285, 2.85, 1.24) - 1000) < 1e-6);

  const cm3 = gramsToCm3(127, 1.27);
  assert(Math.abs(cm3 - 100) < 1e-9);
  assert(Math.abs(cm3ToGrams(cm3, 1.27) - 127) < 1e-9);

  // Casos límite
  for (const bad of [0, -10, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(gramsToMeters(bad, 1.75, 1.24), 0);
    assert.equal(metersToGrams(bad, 1.75, 1.24), 0);
    assert.equal(gramsToCm3(bad, 1.24), 0);
    assert.equal(cm3ToGrams(bad, 1.24), 0);
  }
  assert.equal(gramsToMeters(100, 0, 1.24), 0);
  assert.equal(gramsToMeters(100, 1.75, -1), 0);
  assert.equal(gramsToMeters(100, 1e-200, 1.24), 0, 'Subnormal underflow debe retornar 0 finito');
  assert.equal(gramsToMeters(1e308, 1.75, 0.01), 0, 'Overflow debe retornar 0 finito');

  // Tara
  const normal = estimateNetFromTare(750, 250, 1000);
  assert.equal(normal.netGrams, 500);
  assert.equal(normal.remainingPct, 50);
  assert.equal(normal.isBelowTare, false);
  assert.equal(normal.exceedsCapacity, false);

  const below = estimateNetFromTare(180, 250, 1000);
  assert.equal(below.netGrams, 0);
  assert.equal(below.isBelowTare, true);

  const over = estimateNetFromTare(1300, 220, 1000);
  assert.equal(over.netGrams, 1080);
  assert.equal(over.remainingPct, 100);
  assert.equal(over.exceedsCapacity, true);

  assert(SPOOL_TARE_PRESETS.length >= 8);
  for (const p of SPOOL_TARE_PRESETS) {
    assert(p.tareGrams > 0 && p.capacityGrams > 0);
    assert(p.label.es && p.label.en && p.label.pt && p.label.it);
  }
  console.log('  ✓ filamentMath.ts verificado al 100%.');
}

// -------------------------------------------------------------
// Grupo 2: printCalculator.ts
// -------------------------------------------------------------
console.log('▶ Grupo 2: printCalculator.ts (costos, margen/markup, lote, override, ES/EN/PT/IT, XSS)...');
{
  const quoteInput = {
    jobName: 'Soporte VESA',
    materials: [
      { name: 'PLA Negro', grams: 100, spoolPrice: 90000, spoolWeightGrams: 1000, wastePct: 10 }, // 110g * 90 = 9900
      { name: 'PETG Blanco', grams: 20, costPerGram: 120, wasteGrams: 5 }, // 25g * 120 = 3000
    ],
    printTimeSeconds: 14400, // 4h
    printerWattage: 150,     // 0.6 kWh
    electricityRatePerKwh: 850, // 510
    machineHourlyRate: 2500, // 10000
    laborHourlyRate: 20000,
    setupMinutes: 15,        // 0.25h -> 5000
    postProcessMinutes: 15,  // 0,25 h × 2 unidades = 10000
    postProcessPerUnit: true,
    flatFee: 1590,
    failurePct: 10,
    profitPct: 50,
    pricingMode: 'margin',
    taxPct: 19,
    batchUnits: 2,
  };

  const res = calculatePrintQuote(quoteInput);
  assert.equal(res.batchUnits, 2);
  assert.equal(res.printHours, 4);
  assert(Math.abs(res.energyKwh - 0.6) < 1e-9);
  assert(Math.abs(res.materialCost - 12900) < 1e-6);
  assert(Math.abs(res.electricityCost - 510) < 1e-6);
  assert(Math.abs(res.machineCost - 10000) < 1e-6);
  assert(Math.abs(res.laborCost - 15000) < 1e-6);
  assert(Math.abs(res.flatFeeCost - 1590) < 1e-6);
  assert(Math.abs(res.directCost - 40000) < 1e-6);
  assert(Math.abs(res.failureBufferCost - 4000) < 1e-6);
  assert(Math.abs(res.productionCost - 44000) < 1e-6);
  // Un margen del 50 % duplica productionCost.
  assert(Math.abs(res.subtotalBeforeTax - 88000) < 1e-6);
  assert(Math.abs(res.profitAmount - 44000) < 1e-6);
  assert(Math.abs(res.taxAmount - 88000 * 0.19) < 1e-6);
  assert(Math.abs(res.unitTotalWithTax * 2 - res.totalWithTax) < 1e-9);

  const shareSum =
    res.shares.materialPct +
    res.shares.electricityPct +
    res.shares.machinePct +
    res.shares.laborPct +
    res.shares.flatFeePct +
    res.shares.failurePct;
  assert(Math.abs(shareSum - 100) < 1e-9);

  // Amortización, límite del margen al 100 % y entradas nulas
  const amortRes = calculatePrintQuote({
    materials: [],
    printHours: 2,
    printerWattage: 100,
    electricityRatePerKwh: 500,
    machinePrice: 1000000,
    machineLifespanHours: 2000,
    maintenancePerHour: 100,
    preferMachineAmortization: true,
    pricingMode: 'margin',
    profitPct: 100, // Limitar a 99,9.
  });
  assert.equal(amortRes.effectiveMachineHourlyRate, 600);
  assert(Number.isFinite(amortRes.totalWithTax) && amortRes.totalWithTax > 0);

  const zeroRes = calculatePrintQuote({
    materials: [],
    printerWattage: 0,
    electricityRatePerKwh: 0,
  });
  assert.equal(zeroRes.productionCost, 0);
  assert.equal(zeroRes.shares.materialPct, 0);

  // Fijar targetTotalPrice por debajo del costo.
  const belowCostRes = calculatePrintQuote({
    ...quoteInput,
    targetTotalPrice: 30000,
    targetPriceIncludesTax: true,
  });
  assert.equal(belowCostRes.isPriceOverridden, true);
  assert.equal(belowCostRes.isBelowCost, true);

  // Fallback printTimeSeconds negativo -> printHours & guarda overflow extremo 1e308
  const negTimeRes = calculatePrintQuote({
    materials: [{ name: 'PLA', grams: 100, costPerGram: 50 }],
    printTimeSeconds: -5,
    printHours: 3,
    printerWattage: 100,
    electricityRatePerKwh: 500,
    machineHourlyRate: 1000,
  });
  assert.equal(negTimeRes.printHours, 3, 'printTimeSeconds negativo debe caer a printHours');

  const extremeRes = calculatePrintQuote({
    materials: [{ name: 'Huge', grams: 1e308, costPerGram: 100 }],
    printerWattage: 100,
    electricityRatePerKwh: 500,
    failurePct: 0,
  });
  assert(Number.isFinite(extremeRes.productionCost), 'productionCost debe ser finito ante overflow 1e308');
  assert(Number.isFinite(extremeRes.totalWithTax), 'totalWithTax debe ser finito ante overflow 1e308');
  assert(Number.isFinite(extremeRes.shares.materialPct), 'shares debe ser finito ante overflow 1e308');

  // Cuatro idiomas y varias monedas, escape de HTML y exportación sin conexión
  const expectedQuoteLabels = {
    es: {
      title: 'Cotización de Impresión 3D',
      untitled: 'Impresión 3D',
      breakdown: 'Desglose de costos',
      prod: 'Costo de producción',
      tax: 'Impuestos',
      unit: 'Precio por unidad',
    },
    en: {
      title: '3D Print Quote',
      untitled: '3D Print',
      breakdown: 'Cost breakdown',
      prod: 'Production cost',
      tax: 'Tax',
      unit: 'Unit price',
    },
    pt: {
      title: 'Orçamento de Impressão 3D',
      untitled: 'Impressão 3D',
      breakdown: 'Detalhamento de custos',
      prod: 'Custo de produção',
      tax: 'Impostos',
      unit: 'Preço unitário',
    },
    it: {
      title: 'Preventivo di stampa 3D',
      untitled: 'Stampa 3D',
      breakdown: 'Dettaglio dei costi',
      prod: 'Costo di produzione',
      tax: 'Imposte',
      unit: 'Prezzo unitario',
    },
  };

  for (const lang of ['es', 'en', 'pt', 'it']) {
    const expected = expectedQuoteLabels[lang];
    for (const cur of ['COP', 'USD', 'EUR', 'BRL']) {
      const txt = formatQuoteText(quoteInput, res, {
        lang,
        currency: cur,
        formatMoney: (n) => fmtMoney(n, cur, lang),
        workshopName: 'Taller <script>alert("xss")</script> & Co',
        clientName: 'Cliente "VIP"',
        notes: 'Entrega <img src=x onerror=alert(1)>',
      });
      assert(txt.length > 50);
      assert(txt.includes(expected.title), `formatQuoteText(${lang}) debe incluir título`);
      assert(txt.includes(expected.prod), `formatQuoteText(${lang}) debe incluir costo de producción`);
      assert(txt.includes(expected.tax), `formatQuoteText(${lang}) debe incluir impuestos`);
      assert(txt.includes(expected.unit), `formatQuoteText(${lang}) debe incluir precio unitario`);

      const html = formatQuoteHtml(quoteInput, res, {
        lang,
        currency: cur,
        formatMoney: (n) => fmtMoney(n, cur, lang),
        workshopName: 'Taller <script>alert("xss")</script> & Co',
        clientName: 'Cliente "VIP"',
        notes: 'Entrega <img src=x onerror=alert(1)>',
      });
      assert(!html.includes('<script>'), 'XSS: <script> debe estar escapado en HTML');
      assert(!html.includes('<img '), 'XSS: <img debe estar escapado en HTML');
      assert(html.includes('&lt;script&gt;'), 'HTML debe contener payload escapado');
      assert(!/https?:\/\/|\/\/cdn/i.test(html), 'HTML de cotización debe ser 100% offline');
      assert(html.includes(`<html lang="${lang}">`), `HTML(${lang}) debe emitir <html lang="${lang}">`);
      assert(html.includes(expected.title), `HTML(${lang}) debe incluir título`);
      assert(html.includes(expected.breakdown), `HTML(${lang}) debe incluir desglose`);
    }

    const untitledTxt = formatQuoteText({ ...quoteInput, jobName: '' }, res, {
      lang,
      currency: 'COP',
      formatMoney: (n) => fmtMoney(n, 'COP', lang),
    });
    assert(untitledTxt.includes(expected.untitled), `formatQuoteText(${lang}) untitled esperado`);

    const untitledHtml = formatQuoteHtml({ ...quoteInput, jobName: '' }, res, {
      lang,
      currency: 'COP',
      formatMoney: (n) => fmtMoney(n, 'COP', lang),
    });
    assert(untitledHtml.includes(expected.untitled), `formatQuoteHtml(${lang}) untitled esperado`);
  }
  console.log('  ✓ printCalculator.ts verificado (cálculos, ES/EN/PT/IT, COP/USD/EUR/BRL, XSS, 100% offline).');
}

// -------------------------------------------------------------
// Grupo 3: Multi-Slicer & .3mf ZIP Central-Directory en memoria
// -------------------------------------------------------------
console.log('▶ Grupo 3: Multi-slicer y .3mf Central-Directory en memoria...');
{
  const fixturesDir = path.resolve('test-fixtures');
  for (const fx of [
    'cura_benchy.gcode',
    'simplify3d_bracket.gcode',
    'ideamaker_housing.gcode',
    'creality_v4_print.gcode',
    'prusaslicer_cover.gcode',
    'klipper_macro_part.gcode',
  ]) {
    const raw = fs.readFileSync(path.join(fixturesDir, fx), 'utf8');
    const job = parseGcodeText(raw, fx);
    assert(job !== null, `Fixture ${fx} debe parsearse correctamente`);
    assert(job.filaments.length >= 1 && job.totalGrams > 0, `Fixture ${fx} debe tener gramos > 0`);
  }

  // Construcción sintética de .3mf con bit-3 (compSize=0 en cabecera local)
  function buildSyntheticBit3Zip(entries) {
    const locals = [];
    const cds = [];
    let offset = 0;
    for (const e of entries) {
      const nameBuf = Buffer.from(e.name, 'utf8');
      const raw = Buffer.from(e.content, 'utf8');
      const comp = zlib.deflateRawSync(raw);

      const lh = Buffer.alloc(30);
      lh.writeUInt32LE(0x04034b50, 0);
      lh.writeUInt16LE(20, 4);
      lh.writeUInt16LE(0x0808, 6); // bit 3 + utf8
      lh.writeUInt16LE(8, 8);
      lh.writeUInt16LE(nameBuf.length, 26);

      const dd = Buffer.alloc(16);
      dd.writeUInt32LE(0x08074b50, 0);
      dd.writeUInt32LE(comp.length, 8);
      dd.writeUInt32LE(raw.length, 12);

      locals.push(lh, nameBuf, comp, dd);

      const cd = Buffer.alloc(46);
      cd.writeUInt32LE(0x02014b50, 0);
      cd.writeUInt16LE(20, 4);
      cd.writeUInt16LE(20, 6);
      cd.writeUInt16LE(0x0808, 8);
      cd.writeUInt16LE(8, 10);
      cd.writeUInt32LE(comp.length, 20);
      cd.writeUInt32LE(raw.length, 24);
      cd.writeUInt16LE(nameBuf.length, 28);
      cd.writeUInt32LE(offset, 42);
      cds.push(cd, nameBuf);

      offset += lh.length + nameBuf.length + comp.length + dd.length;
    }
    const cdBuf = Buffer.concat(cds);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 8);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(cdBuf.length, 12);
    eocd.writeUInt32LE(offset, 16);
    return Buffer.concat([...locals, cdBuf, eocd]);
  }

  const synthBuf = buildSyntheticBit3Zip([
    { name: 'Metadata/slice_info.config', content: '<config><plate><metadata key="index" value="1"/><object name="TestPart"/></plate><plate><metadata key="index" value="2"/><object name="SecondPart"/></plate></config>' },
    { name: 'Metadata/plate_1.gcode', content: '; total layers count = 50\n; estimated printing time (normal mode) = 30m 0s\n; filament used [g] = 12.0\n' },
    { name: 'Metadata/plate_2.gcode', content: '; total layers count = 40\n; estimated printing time (normal mode) = 20m 0s\n; filament used [g] = 9.5\n' },
  ]);

  const plates = extractGcodePlatesFrom3mf(synthBuf);
  assert.equal(plates.length, 2);
  assert.equal(plates[0].plateIndex, 1);
  assert.equal(plates[1].plateIndex, 2);
  assert(plates[0].sliceInfoXml?.includes('TestPart'));
  assert(extractGcodeText(synthBuf).includes('; filament used [g] = 12.0'));

  console.log('  ✓ Multi-slicer y .3mf Central-Directory verificados.');
}

// -------------------------------------------------------------
// Grupo 4: i18n.ts (paridad completa ES/EN/PT/IT, placeholders, t())
// -------------------------------------------------------------
console.log('▶ Grupo 4: i18n.ts (paridad de claves y placeholders ES/EN/PT/IT)...');
{
  const LANGS = ['es', 'en', 'pt', 'it', 'de', 'fr'];
  assert.deepEqual(Object.keys(TRANSLATIONS).sort(), [...LANGS].sort());

  const esKeys = Object.keys(TRANSLATIONS.es).sort();
  assert(esKeys.length >= 232, `Se esperan >=232 claves, encontradas ${esKeys.length}`);

  const extractPlaceholders = (s) => {
    const set = new Set();
    for (const m of s.matchAll(/\{(\w+)\}/g)) set.add(m[1]);
    return [...set].sort();
  };

  for (const lang of LANGS) {
    const langKeys = Object.keys(TRANSLATIONS[lang]).sort();
    assert.deepEqual(langKeys, esKeys, `Paridad de claves fallida para ${lang}`);

    for (const key of esKeys) {
      const val = TRANSLATIONS[lang][key];
      assert.equal(typeof val, 'string', `${lang}.${key} debe ser string`);
      assert(val.trim().length > 0, `${lang}.${key} no puede estar vacío`);
      assert.deepEqual(
        extractPlaceholders(val),
        extractPlaceholders(TRANSLATIONS.es[key]),
        `Placeholders de ${lang}.${key} no coinciden con es`,
      );
    }
  }

  assert.equal(t('tabShelf', 'es'), 'Estantería');
  assert.equal(t('tabShelf', 'en'), 'Shelf');
  assert.equal(t('tabShelf', 'pt'), 'Estante');
  assert.equal(t('tabShelf', 'it'), 'Scaffale');
  assert.equal(t('toolsDraftLoaded', 'it', { source: 'Coda Slicer' }), 'Dati caricati da Coda Slicer');
  assert.equal(t('tabShelf', 'xx'), TRANSLATIONS.es.tabShelf, 'Idioma desconocido debe caer a es');

  console.log(`  ✓ i18n.ts verificado (${esKeys.length} claves × ${LANGS.length} idiomas con placeholders exactos).`);
}

// -------------------------------------------------------------
// Grupo 5: roll.ts (etiquetas y formateadores ES/EN/PT/IT)
// -------------------------------------------------------------
console.log('▶ Grupo 5: roll.ts (etiquetas, COP $ 89.900, fmtNum, fmtDate, fmtRelative)...');
{
  const expectedLevels = {
    es: { ok: 'Bien surtido', low: 'Queda poco', critical: 'Crítico', empty: 'Agotado' },
    en: { ok: 'Well stocked', low: 'Running low', critical: 'Critical', empty: 'Empty' },
    pt: { ok: 'Bem abastecido', low: 'Acabando', critical: 'Crítico', empty: 'Esgotado' },
    it: { ok: 'Scorta sufficiente', low: 'In esaurimento', critical: 'Scorta critica', empty: 'Esaurita' },
  };
  const expectedStatuses = {
    es: { sealed: 'Sellado', in_use: 'En uso', dry: 'Seco', empty: 'Agotado' },
    en: { sealed: 'Sealed', in_use: 'In use', dry: 'Dry', empty: 'Empty' },
    pt: { sealed: 'Selado', in_use: 'Em uso', dry: 'Seco', empty: 'Esgotado' },
    it: { sealed: 'Sigillata', in_use: 'In uso', dry: 'Essiccata', empty: 'Esaurita' },
  };
  const expectedFinishes = {
    es: { matte: 'Mate', glossy: 'Brillante', translucent: 'Translúcido', silk: 'Seda', glitter: 'Glitter' },
    en: { matte: 'Matte', glossy: 'Glossy', translucent: 'Translucent', silk: 'Silk', glitter: 'Glitter' },
    pt: { matte: 'Fosco', glossy: 'Brilhante', translucent: 'Translúcido', silk: 'Seda', glitter: 'Glitter' },
    it: { matte: 'Opaco', glossy: 'Lucido', translucent: 'Traslucido', silk: 'Seta', glitter: 'Glitter' },
  };
  const expectedOtherMat = { es: 'Otro', en: 'Other', pt: 'Outro', it: 'Altro' };
  const localeByLang = { es: 'es', en: 'en-US', pt: 'pt-BR', it: 'it-IT' };

  const normSpace = (s) => s.replace(/\u00a0/g, ' ');

  for (const lang of ['es', 'en', 'pt', 'it']) {
    for (const lvl of ['ok', 'low', 'critical', 'empty']) {
      assert.equal(getLevelLabel(lvl, lang), expectedLevels[lang][lvl]);
    }
    for (const st of STATUSES) {
      assert.equal(getStatusLabel(st, lang), expectedStatuses[lang][st]);
    }
    for (const fin of FINISHES) {
      assert.equal(getFinishLabel(fin, lang), expectedFinishes[lang][fin]);
    }
    assert.equal(getMaterialLabel('Otro', lang), expectedOtherMat[lang]);
    assert.equal(getMaterialLabel('PLA', lang), 'PLA');

    // Preservación exacta COP ($ 89.900 y $ 89,9/g) en los 4 idiomas
    assert.equal(normSpace(fmtMoney(89900, 'COP', lang)), '$ 89.900');
    assert.equal(normSpace(fmtMoney(89900, '$', lang)), '$ 89.900');
    assert.equal(normSpace(fmtCostPerGram(89.9, 'COP', lang)), '$ 89,9/g');

    // Otras monedas
    for (const cur of ['USD', 'EUR', 'BRL']) {
      const m = fmtMoney(123.45, cur, lang);
      const cpg = fmtCostPerGram(0.125, cur, lang);
      assert(m.length > 0 && /\d/.test(m));
      assert(cpg.endsWith('/g'));
    }

    // fmtG, fmtGRaw, fmtNum (ambos overloads)
    assert.equal(fmtG(250, lang), '250 g');
    assert.equal(fmtG(1500, lang), lang === 'en' ? '1.5 kg' : '1,5 kg');
    assert.equal(
      fmtGRaw(12345, lang),
      new Intl.NumberFormat(localeByLang[lang], { maximumFractionDigits: 0 }).format(12345),
    );
    assert.equal(
      fmtNum(12345.67, lang),
      new Intl.NumberFormat(localeByLang[lang], { maximumFractionDigits: 0 }).format(12345.67),
    );
    assert.equal(
      fmtNum(12345.67, 2, lang),
      new Intl.NumberFormat(localeByLang[lang], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(12345.67),
    );

    // fmtDate
    assert.equal(fmtDate(undefined, lang), '—');
    assert.equal(fmtDate('not-a-date', lang), '—');
    const formattedDate = fmtDate('2026-10-05', lang);
    assert.equal(
      formattedDate,
      new Intl.DateTimeFormat(localeByLang[lang], {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date('2026-10-05T12:00:00')),
    );
  }

  // fmtRelative
  const nowMs = Date.now();
  const relCases = [
    [new Date(nowMs - 10_000).toISOString(), { es: 'hace un momento', en: 'just now', pt: 'agora mesmo', it: 'poco fa' }],
    [new Date(nowMs - 5 * 60_000 - 5_000).toISOString(), { es: 'hace 5 min', en: '5 min ago', pt: 'há 5 min', it: '5 min fa' }],
    [new Date(nowMs - 3 * 3_600_000 - 10_000).toISOString(), { es: 'hace 3 h', en: '3 h ago', pt: 'há 3 h', it: '3 h fa' }],
    [new Date(nowMs - 30 * 3_600_000).toISOString(), { es: 'ayer', en: 'yesterday', pt: 'ontem', it: 'ieri' }],
    [new Date(nowMs - 5 * 86_400_000 - 10_000).toISOString(), { es: 'hace 5 días', en: '5 days ago', pt: 'há 5 dias', it: '5 giorni fa' }],
  ];
  for (const [iso, expectedByLang] of relCases) {
    for (const lang of ['es', 'en', 'pt', 'it']) {
      assert.equal(fmtRelative(iso, lang), expectedByLang[lang]);
    }
  }
  const oldIso = new Date(nowMs - 45 * 86_400_000).toISOString();
  assert.equal(fmtRelative(oldIso, 'it'), fmtDate(oldIso, 'it'));

  console.log('  ✓ roll.ts verificado (etiquetas, COP $ 89.900, fmtNum/fmtG, fmtDate, fmtRelative).');
}

// -------------------------------------------------------------
// Grupo 6: gcodeParser.ts (es por defecto y en/pt/it explícitos)
// -------------------------------------------------------------
console.log('▶ Grupo 6: gcodeParser.ts (localización ES/EN/PT/IT y default ES)...');
{
  // formatJobName
  assert.equal(formatJobName([], 2, '2026-10-05'), 'Placa 2 · 2026-10-05');
  assert.equal(formatJobName([], 2, '2026-10-05', 'en'), 'Plate 2 · 2026-10-05');
  assert.equal(formatJobName([], 2, '2026-10-05', 'pt'), 'Placa 2 · 2026-10-05');
  assert.equal(formatJobName([], 2, '2026-10-05', 'it'), 'Piatto 2 · 2026-10-05');

  assert.equal(formatJobName(['A', 'B', 'C', 'D', 'E'], 1), 'A, B, C +2 más');
  assert.equal(formatJobName(['A', 'B', 'C', 'D', 'E'], 1, undefined, 'en'), 'A, B, C +2 more');
  assert.equal(formatJobName(['A', 'B', 'C', 'D', 'E'], 1, undefined, 'pt'), 'A, B, C +2 mais');
  assert.equal(formatJobName(['A', 'B', 'C', 'D', 'E'], 1, undefined, 'it'), 'A, B, C +2 altri');

  // parseGcodeSettingsId
  assert.deepEqual(parseGcodeSettingsId('Silk PLA'), { brand: 'Genérico', material: 'PLA', finish: 'silk' });
  assert.deepEqual(parseGcodeSettingsId('Silk PLA', 'en'), { brand: 'Generic', material: 'PLA', finish: 'silk' });
  assert.deepEqual(parseGcodeSettingsId('Silk PLA', 'pt'), { brand: 'Genérico', material: 'PLA', finish: 'silk' });
  assert.deepEqual(parseGcodeSettingsId('Silk PLA', 'it'), { brand: 'Generico', material: 'PLA', finish: 'silk' });
  assert.equal(parseGcodeSettingsId('Generic PETG', 'it').brand, 'Generico');

  // parseGcodeText con 'es' por defecto y con 'en', 'pt' e 'it' explícitos
  const mismatchGcode = [
    '; generated by OrcaSlicer 2.3.0 on 2026-10-05 at 10:00:00',
    '; total layers count = 50',
    '; estimated printing time (normal mode) = 30m 0s',
    '; filament used [g] = 12.5',
    '; filament_type = PLA',
    '; filament_colour = #FF0000;#00FF00',
  ].join('\n');

  const jobDefault = parseGcodeText(mismatchGcode, 'plate_1.gcode');
  assert(jobDefault !== null);
  assert(jobDefault.jobName.startsWith('Placa 1'));
  assert.equal(jobDefault.filaments[0].brand, 'Genérico');
  assert(jobDefault.manualReviewReason?.includes('Discrepancia'));

  const expectedParsed = {
    en: { prefix: 'Plate 1', brand: 'Generic', reason: 'Mismatch' },
    pt: { prefix: 'Placa 1', brand: 'Genérico', reason: 'Discrepância' },
    it: { prefix: 'Piatto 1', brand: 'Generico', reason: 'Discrepanza' },
  };
  for (const lang of ['en', 'pt', 'it']) {
    const jobLang = parseGcodeText(mismatchGcode, 'plate_1.gcode', '', [], undefined, lang);
    assert(jobLang !== null);
    assert(jobLang.jobName.startsWith(expectedParsed[lang].prefix));
    assert.equal(jobLang.filaments[0].brand, expectedParsed[lang].brand);
    assert(jobLang.manualReviewReason?.includes(expectedParsed[lang].reason));
  }

  console.log('  ✓ gcodeParser.ts verificado (default ES + EN/PT/IT).');
}

// -------------------------------------------------------------
// Grupo 7: jobDisplayName, parsePriceInput (EN/IT/COP) y languagePack offline
// -------------------------------------------------------------
console.log('▶ Grupo 7: jobDisplayName.ts, parsePriceInput y paquete offline de traducciones...');
{
  const models = ['A', 'B', 'C', 'D', 'E', 'F'];
  const legacyJob = { modelNames: models, jobName: 'A, B, C +3 más' };
  assert.equal(jobDisplayName(legacyJob, 'en'), 'A, B, C +3 more');
  assert.equal(jobDisplayName(legacyJob, 'pt'), 'A, B, C +3 mais');
  assert.equal(jobDisplayName(legacyJob, 'it'), 'A, B, C +3 altri');
  assert.equal(jobDisplayName({ ...legacyJob, jobName: 'Custom +3 más' }, 'en'), 'Custom +3 más');

  const plateJob = {
    modelNames: ['plate_2.stl_id_0_copy_0'],
    plateIndex: 2,
    slicedAt: '2026-12-01T10:20:30.000Z',
    jobName: 'Placa 2 · 2026-12-01 10:20:30',
  };
  assert.equal(jobDisplayName(plateJob, 'en'), 'Plate 2 · 2026-12-01 10:20:30');
  assert.equal(jobDisplayName(plateJob, 'it'), 'Piatto 2 · 2026-12-01 10:20:30');
  assert.equal(jobDisplayName({ ...plateJob, jobName: 'Placa 2 · custom' }, 'it'), 'Placa 2 · custom');

  assert.equal(manualReviewText('Ranura #3 no tiene color definido en el archivo', 'en'), 'Slot #3 has no color defined in the file');
  assert.equal(manualReviewText('raw diagnostic', 'it'), 'raw diagnostic');
  assert.equal(slicerBrand('Genérico', 'en'), 'Generic');
  assert.equal(slicerBrand('Genérico', 'it'), 'Generico');
  assert.equal(slicerBrand('Anycubic', 'it'), 'Anycubic');
  assert.equal(
    usageDisplayNote({ origin: 'gcode', jobName: 'Benchy', note: 'Impresión: Benchy' }, 'en'),
    'Print: Benchy',
  );
  assert.equal(
    usageDisplayNote({ origin: 'gcode', jobName: 'Benchy', note: 'Impresión fallida/parcial (40%): Benchy' }, 'it'),
    'Stampa fallita/parziale (40%): Benchy',
  );

  // parsePriceInput con separadores EN/IT/COP
  assert.equal(parsePriceInput('12,345.50', 'en'), 12345.5);
  assert.equal(parsePriceInput('12.345,50', 'it'), 12345.5);
  assert.equal(parsePriceInput('$ 89.900', 'es'), 89900);

  // Paquete offline de traducciones (validación atómica y rollback)
  const originalShelfIt = TRANSLATIONS.it.tabShelf;
  assert.equal(installLanguagePack([1, [['it', 'tabShelf', 'Scaffale di prova']]]), true);
  assert.equal(t('tabShelf', 'it'), 'Scaffale di prova');
  for (const invalid of [
    [2, []],
    [1, [['xx', 'tabShelf', 'Shelf']]],
    [1, [['it', '__proto__', 'x']]],
    [1, [['it', 'tabShelf', '   ']]],
    [1, [['it', 'jobAdditionalModels', 'Sin placeholders']]],
    [1, [['it', 'tabShelf', 'a'], ['it', 'tabShelf', 'b']]],
    [1, [['it', 'tabShelf', 'Valid row'], ['it', 'missingKey', 'bad']]],
  ]) {
    assert.equal(installLanguagePack(invalid), false);
    assert.equal(t('tabShelf', 'it'), 'Scaffale di prova');
  }
  assert.equal(installLanguagePack([1, []]), true);
  assert.equal(t('tabShelf', 'it'), originalShelfIt);

  console.log('  ✓ jobDisplayName, parsePriceInput y paquete offline verificados.');
}

console.log('\n🎉 ¡TODAS LAS PRUEBAS DE HERRAMIENTAS DE TALLER PASARON EXITOSAMENTE!\n');
