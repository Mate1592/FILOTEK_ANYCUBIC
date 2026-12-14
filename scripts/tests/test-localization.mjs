import assert from 'node:assert/strict';
import { api } from '../../src/lib/api.ts';
import { paletteColorName } from '../../src/lib/palette.ts';
import { DEFAULT_CUSTOM_COLORS } from '../../src/shared/types.ts';
import { getMainMessages } from '../../electron/i18n.ts';
import { installLanguagePack, t } from '../../src/shared/i18nCatalog.ts';
import { getSlotMappingKey, matchSlotToRoll } from '../../src/lib/colorMath.ts';
import { MATERIAL_PRESETS, SPOOL_TARE_PRESETS } from '../../src/lib/filamentMath.ts';
import { jobDisplayName, usageDisplayNote } from '../../src/lib/jobDisplayName.ts';
import { calculatePrintQuote, formatQuoteHtml, formatQuoteText } from '../../src/lib/printCalculator.ts';
import { getExplanatoryTimelineText } from '../../src/lib/restockText.ts';
import { decimal, fmtDate, fmtMoney, fmtNum, getStatusLabel } from '../../src/lib/roll.ts';

const modelNames = ['A', 'B', 'C', 'D'];
const group = {
  deliveryDays: 3, daysUntilDeadline: 2, depletionDate: new Date('2026-11-18T12:00:00'),
  activeOrder: { orderedAt: '2026-11-04', expectedArrival: '2026-11-07' },
};
const input = {
  jobName: 'Calibrazione', materials: [{ name: 'PLA', grams: 12.5, costPerGram: 1 }],
  printerWattage: 0, electricityRatePerKwh: 0, profitPerUnit: 3, batchUnits: 2,
};
const result = calculatePrintQuote(input);
assert.equal(result.profitAmount, 6);
const job = { modelNames, jobName: 'A, B, C +1 más' };
for (const lang of ['es', 'en', 'pt', 'it']) {
  const translate = (key, vars) => t(key, lang, vars);
  const title = jobDisplayName(job, lang);
  assert.equal(title, translate('jobAdditionalModelsOne', { models: 'A, B, C', count: 1 }));
  assert.equal(jobDisplayName({ ...job, jobName: 'Mi modelo +1' }, lang), 'Mi modelo +1');
  for (const [status, key] of Object.entries({
    insufficient_data: 'replenishExplainInsufficient', on_the_way: 'replenishExplainOnTheWay',
    order_now: 'replenishExplainOrderNow', order_soon: 'replenishExplainOrderSoon',
    good_timing: 'replenishExplainGoodTiming',
  })) {
    const actual = getExplanatoryTimelineText({ ...group, status }, translate, lang);
    assert.ok(actual.includes(translate(key).split('{')[0]));
    assert.ok(!actual.includes('{'));
  }
  assert.equal(getExplanatoryTimelineText({ status: 'good_timing' }, translate, lang), '');
  assert.equal(getExplanatoryTimelineText({ ...group, daysUntilDeadline: null }, translate, lang),
    translate('replenishExplainInsufficient'));
  const opts = { lang, currency: 'EUR', formatMoney: (v) => fmtMoney(v, 'EUR', lang), quoteDate: '2026-02-13' };
  const labels = [
    ['common_open_filoteca', 'Menu 003'], ['quote_quoteTitle', 'A & B'],
    ['materialNote_PLA', 'PLA 003'], ['tareLabel_bambu_reusable', 'Tara 003'],
    ['common_sealed', 'Sigillo 003'], ['notePrintPrefix', '003 / {name}'],
    ['dbInvalidBackup', '003 / {reason}'],
    ['index_restore_is_available_only_in_the_desktop', 'Restore 003'],
  ];
  assert.equal(paletteColorName(DEFAULT_CUSTOM_COLORS[0], lang), translate('swatchCharcoalBlack'));
  assert.equal(paletteColorName({ ...DEFAULT_CUSTOM_COLORS[0], id: 'personal' }, lang), DEFAULT_CUSTOM_COLORS[0].name);
  assert.equal(paletteColorName({ ...DEFAULT_CUSTOM_COLORS[0], name: 'Mi color' }, lang), 'Mi color');
  const original = getMainMessages(lang).tray.open;
  const historicalNote = translate('notePrintPrefix', { name: job.jobName });
  assert.ok(installLanguagePack([1, labels.map(([key, text]) => [lang, key, text])]));
  assert.equal(getMainMessages(lang).tray.open, 'Menu 003');
  assert.equal(getMainMessages(lang).notifications.gcodeDetected.body(title, 12.5),
    translate('common_g_ready_in_tray', { v1: title, v2: fmtNum(12.5, 1, lang) }));
  const storage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true, value: { getItem: () => JSON.stringify({ settings: { language: lang } }) },
    });
    assert.deepEqual(await api.backup.restore(), { ok: false, error: 'Restore 003' });
  } finally {
    if (storage) Object.defineProperty(globalThis, 'localStorage', storage);
    else delete globalThis.localStorage;
  }
  assert.equal(MATERIAL_PRESETS.PLA.notes[lang], 'PLA 003');
  assert.equal(SPOOL_TARE_PRESETS[0].label[lang], 'Tara 003');
  assert.equal(getStatusLabel('sealed', lang), 'Sigillo 003');
  // La nota nueva conserva la política de C: se guarda el texto activo, incluido el paquete.
  const note = translate('notePrintPrefix', { name: job.jobName });
  assert.equal(note, '003 / ' + job.jobName);
  assert.equal(usageDisplayNote({ origin: 'gcode', note: historicalNote, jobName: job.jobName }, lang), note);
  assert.equal(usageDisplayNote({ origin: 'manual', note: 'Mi nota', jobName: job.jobName }, lang), 'Mi nota');
  assert.equal(translate('dbInvalidBackup', { reason: 'E003' }), '003 / E003');
  const txt = formatQuoteText(input, result, opts);
  const html = formatQuoteHtml(input, result, opts);
  assert.ok(formatQuoteText(input, result, { ...opts, quoteDate: 'Fecha acordada' }).includes('Fecha acordada'));
  const otherLang = lang === 'es' ? 'it' : 'es';
  const customName = t('quoteDefaultWorkshopName', otherLang);
  assert.ok(formatQuoteText(input, result, { ...opts, workshopName: customName }).startsWith(customName));
  assert.ok(formatQuoteHtml(input, result, { ...opts, workshopName: customName }).includes(customName));
  for (const output of [txt, html]) {
    assert.ok(output.includes(fmtDate(opts.quoteDate, lang)));
    assert.ok(output.includes(decimal(result.totalMaterialGrams, 1, lang)));
    assert.ok(output.includes(opts.formatMoney(result.totalWithTax)));
  }
  assert.ok(txt.includes('A & B'));
  assert.ok(html.includes('A &amp; B'));
  assert.equal(installLanguagePack([1, [[lang, 'tabShelf', 'Prueba'], [lang, 'dbInvalidBackup', '003']]]), false);
  assert.equal(getMainMessages(lang).tray.open, 'Menu 003');
  assert.ok(installLanguagePack([1, []]));
  assert.equal(getMainMessages(lang).tray.open, original);
}
assert.equal(getMainMessages('xx').tray.open, getMainMessages('es').tray.open);
// C mantiene claves exactas y no hereda preferencias de otros alias.
const slot = { brand: 'Generico', materialName: 'PLA', colorHex: '#112233', grams: 5 };
const rolls = ['a', 'b'].map((id) => ({
  id, status: 'in_use', brand: 'Marca', material: 'PLA', finish: 'glossy', colorHex: '#112233', remainingWeight: 100,
}));
const lookup = (mappings) => matchSlotToRoll(slot, rolls, mappings).suggestedRollId;
assert.equal(getSlotMappingKey('Generic', 'PLA', '#112233'), 'generic:::pla:::#112233');
assert.equal(getSlotMappingKey('Genérico', 'PLA', '#112233'), 'genérico:::pla:::#112233');
assert.equal(getSlotMappingKey('Generico', 'PLA', '#112233'), 'generico:::pla:::#112233');
assert.equal(lookup({ 'generic:::pla:::#112233': 'b' }), 'a');
assert.equal(lookup({ 'generic:::pla:::#112233': 'a', 'generico:::pla:::#112233': 'b' }), 'b');
assert.equal(lookup({ 'genérico:::pla:::#112233': 'b' }), 'a');
const conflicting = { 'generic:::pla:::#112233': 'a', 'genérico:::pla:::#112233': 'b' };
assert.equal(lookup(conflicting), 'a');
assert.equal(getSlotMappingKey('Anycubic', 'PLA', '#112233'), 'anycubic:::pla:::#112233');
console.log('Localización verificada en ES, EN, PT e IT.');
