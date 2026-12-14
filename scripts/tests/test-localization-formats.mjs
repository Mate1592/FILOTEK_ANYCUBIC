import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { decimal, fmtNum, fmtDate, fmtMoney, parsePriceInput } from '../../src/lib/roll.ts';
import { calculatePrintQuote, formatQuoteHtml, formatQuoteText } from '../../src/lib/printCalculator.ts';
import { t, installLanguagePack } from '../../src/shared/i18nCatalog.ts';
import { jobDisplayName } from '../../src/lib/jobDisplayName.ts';
const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript-legacy');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const inbox = ts.createSourceFile('InboxView.tsx', read('src/components/inbox/InboxView.tsx'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
const calls = [];
function walk(n) {
  if (ts.isCallExpression(n) && n.arguments[0]?.getText(inbox) === "'InboxView_failed_32'") calls.push(n);
  ts.forEachChild(n, walk);
}
walk(inbox); assert.equal(calls.length, 1);
const badge = (job, translate) => Function('job','t',`return (${calls[0].getText(inbox)})`)(job, translate);
const quoteInput = { jobName:'Mi modelo', materials:[{name:'PLA',grams:1234.5,costPerGram:1}], printerWattage:0,electricityRatePerKwh:0,profitPerUnit:3,batchUnits:2 };
const result = calculatePrintQuote(quoteInput);
assert.equal(result.profitAmount,6);
const locales = {es:'es',en:'en-US',it:'it-IT',pt:'pt-BR'};
for (const lang of ['es','en','it','pt']) {
  const translate = (k,v) => t(k,lang,v);
  for (const n of [0,1.2,1234.5,9999.995,-12.5]) for (const digits of [0,1,2]) {
    assert.equal(decimal(n,digits,lang),new Intl.NumberFormat(locales[lang],{minimumFractionDigits:digits,maximumFractionDigits:digits,useGrouping:false}).format(n));
    assert.equal(fmtNum(n,digits,lang),new Intl.NumberFormat(locales[lang],{minimumFractionDigits:digits,maximumFractionDigits:digits}).format(n));
  }
  assert.equal(badge({printedPercent:30},translate),translate('inboxStatusFailed')+' (30%)');
  assert.equal(badge({printedPercent:0},translate),translate('inboxStatusFailed'));
  assert.equal(badge({},translate),translate('inboxStatusFailed'));
  assert.ok(installLanguagePack([1,[[lang,'InboxView_failed_32','{v1} | {status}']]]));
  assert.equal(badge({printedPercent:30},translate),' (30%) | '+translate('inboxStatusFailed'));
  assert.equal(installLanguagePack([1,[[lang,'InboxView_failed_32','{status}']]]),false);
  assert.equal(badge({printedPercent:30},translate),' (30%) | '+translate('inboxStatusFailed'));
  assert.ok(installLanguagePack([1,[]]));
  for(const n of [0,1,2]) for(const k of ['batchFeasibilityUnmatchedCount','batchSentInboxToast']) {
    const value=translate(k,{count:n}); assert.ok(value.endsWith(String(n))); assert.ok(!value.includes('{count}'));
  }
  assert.equal(jobDisplayName({jobName:'A, B, C +1 más',modelNames:['A','B','C','D']},lang),translate('jobAdditionalModelsOne',{models:'A, B, C',count:1}));
  const opts={lang,currency:'EUR',formatMoney:n=>fmtMoney(n,'EUR',lang)};
  for(const format of [formatQuoteText,formatQuoteHtml]) {
    for (const [quoteDate,expected] of [['2026-03-29',fmtDate('2026-03-29',lang)],['2026-10-25',fmtDate('2026-10-25',lang)],['2026-02-31','2026-02-31'],['2026-02-13T23:59:59Z','2026-02-13T23:59:59Z'],['Fecha acordada','Fecha acordada']]) {
      const output=format(quoteInput,result,{...opts,quoteDate}); assert.ok(output.includes(expected),`${lang} ${quoteDate}`);
      assert.ok(output.includes(decimal(result.totalMaterialGrams,1,lang)));
    }
    const explicit=t('quoteDefaultWorkshopName',lang==='es'?'it':'es');
    assert.ok(format(quoteInput,result,{...opts,workshopName:explicit}).includes(explicit));
    assert.ok(format(quoteInput,result,{...opts,workshopName:''}).includes('Filoteca'));
    assert.ok(format(quoteInput,result,{...opts,workshopName:'Mi taller'}).includes('Mi taller'));
  }
}
assert.match(t('editorPriceHint','en'),/89,900/);assert.equal(parsePriceInput('89,900','en'),89900);assert.equal(parsePriceInput('89.900','en'),89.9);
assert.equal(t('inboxQuoteBtn','it'),'Preventivo');
// La nota de recepción se guarda como texto; se conserva el ISO de C.
assert.match(read('src/store/useStore.ts'),/notes: generatedValue\('noteArrivedFromRestock', lang, \{ date: order\.orderedAt\.slice\(0, 10\) \}\)/);
assert.match(read('src/components/tools/QuoteCalculatorTool.tsx'),/const workshopName = state\.workshopName \?\? t\('quoteDefaultWorkshopName'\)/);
assert.match(read('src/components/tools/QuoteCalculatorTool.tsx'),/workshopName: null/);
console.log(`E3: formatos, badge, paquetes, fechas y exportaciones en cuatro idiomas; TZ=${process.env.TZ || 'local'}.`);
