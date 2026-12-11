import assert from 'node:assert/strict';
import { bindLanguage, message, TRANSLATIONS, translate } from '../src/shared/messages.ts';
import { formatJobName } from '../src/lib/gcodeParser.ts';
import { jobDisplayName, manualReviewText, slicerBrand } from '../src/lib/jobDisplayName.ts';
import { getExplanatoryTimelineText } from '../src/lib/restockText.ts';
import { fmtDate, fmtMoney, fmtG, STATUS_LABEL } from '../src/lib/roll.ts';
import { MATERIAL_PRESETS } from '../src/lib/filamentMath.ts';

const models = Array.from({ length: 10 }, (_, i) => String.fromCharCode(65 + i));
const job = { modelNames: models, jobName: 'A, B, C +7 más' };
const expected = {
  es: ['Reabastecimiento', 'A, B, C +7 más', 'Sellado', 'es', 'es-CO'],
  pt: ['Reabastecimento', 'A, B, C +7 mais', 'Sellado', 'es', 'es-CO'],
  it: ['Riapprovvigionamento', 'A, B, C +7 altri', 'Sigillata', 'it-IT', 'it-IT'],
  en: ['Restock', 'A, B, C +7 more', 'Sealed', 'en-GB', 'en-GB'],
};
for (const [lang, [tab, title, status, locale, moneyLocale]] of Object.entries(expected)) {
  bindLanguage(() => lang);
  const catalog = TRANSLATIONS[lang];
  assert.equal(message('tabReplenish'), tab);
  assert.equal(jobDisplayName(job), title);
  assert.equal(jobDisplayName({ ...job, jobName: 'Custom +7 más' }), 'Custom +7 más');
  assert.equal(jobDisplayName({ jobName: 'Legacy' }), 'Legacy');
  const raw = models.map(name => `${name}.stl_id_0_copy_0`);
  assert.equal(jobDisplayName({ modelNames: raw, jobName: formatJobName(raw, 1) }), title);
  const plate = { modelNames: ['plate_2.stl_id_0_copy_0'], plateIndex: 2, slicedAt: '2026-12-01T10:20:30.000Z' };
  const date = '2026-12-01 10:20:30';
  assert.equal(jobDisplayName({ ...plate, jobName: formatJobName(plate.modelNames, 2, date) }),
    translate('generatedPlate', lang, { plate: 2, suffix: ` · ${date}` }));
  assert.equal(jobDisplayName({ ...plate, jobName: 'Placa 2 · custom' }), 'Placa 2 · custom');
  assert.equal(slicerBrand('Genérico'), catalog.InboxView_generic);
  assert.equal(slicerBrand('Anycubic'), 'Anycubic');
  assert.equal(STATUS_LABEL.sealed, status);
  assert.equal(manualReviewText('Ranura #3 no tiene color definido en el archivo'), translate('reviewMissingColor', lang, { slot: 3 }));
  assert.equal(manualReviewText('raw diagnostic'), 'raw diagnostic');
  assert.ok(MATERIAL_PRESETS.PETG.notes[lang]);
  assert.equal(fmtG(1250), new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(1.25) + ' kg');
  assert.equal(fmtMoney(12.5, 'EUR'), new Intl.NumberFormat(moneyLocale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(12.5));
  const example = { deliveryDays: 4, daysUntilDeadline: 3, depletionDate: new Date('2026-12-25T12:00:00'), activeOrder: { orderedAt: '2026-12-01', expectedArrival: '2026-12-05' } };
  for (const [state, key] of Object.entries({
    insufficient_data: 'ReplenishmentView_log_at_least_3_prints_or_enter',
    on_the_way: 'ReplenishmentView_order_placed_on_estimated_arrival',
    order_now: 'ReplenishmentView_order_deadline_missed_runs_out_on_if',
    order_soon: 'ReplenishmentView_runs_out_on_order_today_for_arrival',
    good_timing: 'ReplenishmentView_runs_out_on_order_today_for_arrival_72',
  })) {
    const actual = getExplanatoryTimelineText({ ...example, status: state });
    assert.ok(actual.startsWith(catalog[key].split('{')[0]), state);
    assert.ok(!actual.includes('{'), state);
    if (state === 'insufficient_data') assert.equal(actual, catalog[key]);
    if (state === 'on_the_way') assert.ok(actual.includes(fmtDate(example.activeOrder.expectedArrival)));
  }
  assert.equal(getExplanatoryTimelineText({ status: 'good_timing' }), '');
}
console.log('PASS: 4 languages, 24 Restock branch cases, runtime switching, legacy job names, diagnostics, dates and number formatting.');

const { decimal } = await import('../src/shared/messages.ts');
const { parsePriceInput } = await import('../src/lib/roll.ts');
bindLanguage(() => 'it');
assert.equal(decimal(12.5, 2), '12,50');
assert.equal(decimal(12.5, 2, 'en'), '12.50');
assert.equal(parsePriceInput('12,345.50', 'en-GB'), 12345.5);
assert.equal(parsePriceInput('12.345,50', 'it-IT'), 12345.5);
assert.equal(jobDisplayName({ jobName: 'Placa 2', modelNames: [], plateIndex: 2 }), 'Piatto 2');
assert.equal(jobDisplayName({ jobName: 'Placa 2 custom', modelNames: [], plateIndex: 2 }), 'Placa 2 custom');
assert.equal(translate('unknownKey', 'it'), 'unknownKey');
assert.equal(translate('toString', 'it'), 'toString');
assert.equal(translate('tabShelf', 'unknown'), TRANSLATIONS.es.tabShelf);
const savedShelf = TRANSLATIONS.it.tabShelf;
try {
  delete TRANSLATIONS.it.tabShelf;
  assert.equal(translate('tabShelf', 'it'), TRANSLATIONS.es.tabShelf);
} finally {
  TRANSLATIONS.it.tabShelf = savedShelf;
}
console.log('PASS: missing translations, unknown language, generated plate names, localized decimal display and price input.');

const { installLanguagePack, localizedValues } = await import('../src/shared/messages.ts');
const materialNotes = localizedValues('materialNote_PETG');
const originalNote = materialNotes.it;
assert.ok(installLanguagePack([1, [['it', 'tabShelf', 'Scaffale di prova'], ['it', 'materialNote_PETG', 'Nota di prova']]]));
assert.equal(materialNotes.it, 'Nota di prova');
assert.equal(message('tabShelf'), 'Scaffale di prova');
for (const invalid of [
  [2, []], [1, [['xx', 'tabShelf', 'Shelf']]], [1, [['it', '__proto__', 'x']]],
  [1, [['it', 'tabShelf', ' ']]], [1, [['it', 'jobAdditionalModels', 'No placeholders']]],
  [1, [['it', 'tabShelf', 'x'], ['it', 'tabShelf', 'y']]],
  [1, [['it', 'tabShelf', 'Valid first row'], ['it', 'missing', 'invalid']]],
]) {
  assert.equal(installLanguagePack(invalid), false);
  assert.equal(message('tabShelf'), 'Scaffale di prova');
}
assert.ok(installLanguagePack([1, []]));
assert.equal(message('tabShelf'), savedShelf);
assert.equal(materialNotes.it, originalNote);
console.log('PASS: external pack, rejection without partial application, bundled rollback and live technical labels.');
