import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { getSlotMappingKey, matchSlotToRoll } from '../../src/lib/colorMath.ts';
import { t, installLanguagePack, generatedValue } from '../../src/shared/i18nCatalog.ts';
import { usageDisplayNote } from '../../src/lib/jobDisplayName.ts';
const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript-legacy');
const source = readFileSync(new URL('../../src/store/useStore.ts', import.meta.url), 'utf8');
const sf = ts.createSourceFile('useStore.ts', source, ts.ScriptTarget.Latest, true);
assert.equal(sf.parseDiagnostics.length, 0);
const noteCalls = [], mappingCalls = [];
function walk(n) {
  if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'note' && n.initializer.getText(sf).includes('notePrintPrefix')) noteCalls.push(n.initializer);
  if (ts.isPropertyAssignment(n) && n.name.getText(sf) === 'note' && n.initializer.getText(sf).includes('noteFailedPrintPrefix')) noteCalls.push(n.initializer);
  if (ts.isCallExpression(n) && n.expression.getText(sf) === 'getSlotMappingKey') mappingCalls.push(n);
  ts.forEachChild(n, walk);
}
walk(sf);
assert.equal(noteCalls.length, 2);
assert.equal(mappingCalls.length, 2);
for (const call of mappingCalls) assert.equal(call.arguments.length, 3);
const brands = ['Generic', 'Genérico', 'Generico', 'Anycubic', '  Anycubic  '];
const rolls = brands.slice(0, 4).map((brand, i) => ({ id: String(i), brand, material: 'PLA', finish: 'glossy', colorHex: '#112233', status: 'in_use', remainingWeight: 100 }));
const saved = { 'generic:::pla:::#112233': '0', 'genérico:::pla:::#112233': '1' };
const notes = [];
for (const lang of ['es','en','it','pt']) {
  for (const pack of [false, true]) {
    assert.ok(installLanguagePack([1, pack ? [[lang, 'notePrintPrefix','007 / {name}'], [lang, 'noteFailedPrintPrefix','007 / {pct}% / {name}']] : []]));
    const job = { jobName: 'Mi modelo', filename: 'archivo.gcode' }; const percent = 30;
    for (const node of noteCalls) {
      const expr = node.getText(sf);
      assert.match(expr, /^generatedValue\(/);
      const actual = Function('generatedValue','lang','job','percent',`return (${expr})`)(generatedValue,lang,job,percent);
      assert.equal(actual, t(expr.includes('noteFailed') ? 'noteFailedPrintPrefix' : 'notePrintPrefix', lang, {name:job.jobName,pct:percent}));
      notes.push(actual);
      assert.equal(usageDisplayNote({origin:'manual',note:actual,jobName:job.jobName},lang),actual);
    }
    for (let i=0;i<brands.length;i++) {
      const slot = {brand:brands[i],materialName:'PLA',colorHex:'#112233',grams:5};
      assert.equal(getSlotMappingKey(slot.brand,slot.materialName,slot.colorHex),`${brands[i].trim().toLowerCase()}:::pla:::#112233`);
      assert.equal(matchSlotToRoll(slot,rolls,saved).suggestedRollId,String(Math.min(i,3)));
    }
  }
}
assert.ok(installLanguagePack([1,[]]));
const pt = t('noteFailedPrintPrefix','pt',{pct:30,name:'X'});
assert.equal(usageDisplayNote({note:pt,origin:'gcode',jobName:'X'},'en'),pt);
console.log('E2: 40 casos de matching exacto, 16 notas del caller real con/sin paquete; PT histórico conservado (defecto previo).');
