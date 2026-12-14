import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { t, TRANSLATIONS, generatedValue, localizedValues, installLanguagePack } from '../../src/shared/i18nCatalog.ts';
import { normalizeMainLang, localeToLang, getMainMessages } from '../../electron/i18n.ts';
import { getStatusLabel, fmtMoney, fmtNum, parsePriceInput, fmtDate, decimal } from '../../src/lib/roll.ts';
import { parseGcodeSettingsId, formatJobName } from '../../src/lib/gcodeParser.ts';
import { jobDisplayName, usageDisplayNote, slicerBrand } from '../../src/lib/jobDisplayName.ts';
import { getSlotMappingKey } from '../../src/lib/colorMath.ts';
import { computeProductKey } from '../../src/lib/replenishment.ts';
const locales = {es:'es',en:'en-US',it:'it-IT',pt:'pt-BR',de:'de-DE',fr:'fr-FR'};
const original = Object.fromEntries(Object.keys(locales).map(l=>[l,JSON.parse(readFileSync(new URL(`../src/shared/locales/${l}.json`,import.meta.url),'utf8'))]));
let count=0;
try {
 for (const [lang,loc] of Object.entries(locales)) {
   assert.equal(normalizeMainLang(lang),lang);assert.equal(localeToLang(loc),lang);
   for(const [key,val] of Object.entries(original[lang])) {assert.equal(t(key,lang),val); count++;}
   for (const n of [0,1,2,12.5,1234.56]) {
     assert.equal(decimal(n,2,lang),new Intl.NumberFormat(loc,{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:false}).format(n));
     assert.equal(fmtNum(n,2,lang),new Intl.NumberFormat(loc,{minimumFractionDigits:2,maximumFractionDigits:2}).format(n));
   }
   assert.equal(getMainMessages(lang).tray.open,t('common_open_filoteca',lang));
   assert.equal(getStatusLabel('sealed',lang),t('common_sealed',lang));
   assert.equal(localizedValues('tabShelf')[lang],original[lang].tabShelf);
   assert.ok(installLanguagePack([1,[[lang,'tabShelf','TEST E8M'],[lang,'common_sealed','TEST status']]]));
   assert.equal(localizedValues('tabShelf')[lang],'TEST E8M');assert.equal(getStatusLabel('sealed',lang),'TEST status');
   assert.equal(installLanguagePack([1,[[lang,'tabShelf','BAD'],['xx','tabShelf','bad']]]),false);assert.equal(t('tabShelf',lang),'TEST E8M');
   assert.equal(installLanguagePack([1,[[lang,'tabShelf','BAD'],[lang,'tabShelf','BAD 2']]]),false);assert.equal(t('tabShelf',lang),'TEST E8M');
   assert.ok(installLanguagePack([1,[]]));assert.equal(t('tabShelf',lang),original[lang].tabShelf);
 }
 assert.equal(normalizeMainLang('xx'),'es');assert.equal(localeToLang('xx-XX'),'es');
 assert.ok(installLanguagePack([1,[['it','tabShelf','Legacy IT'],['en','tabShelf','Legacy EN']]]));assert.equal(t('tabShelf','it'),'Legacy IT');assert.equal(t('tabShelf','fr'),original.fr.tabShelf);
 assert.ok(installLanguagePack([1,[]]));
 for (const lang of ['de','fr']) {
   // Identity-bearing automatic values must not depend on new locale or an active display pack.
   const keys=['commonGenericBrand','commonFilamentFallback','commonCustomColorName','editorCustomColorFallback','defaultShelfLocation','noteMarkedFinished','noteAddedFromShopping'];
   const rows=keys.flatMap(k=>[[lang,k,'OVERRIDE new'],['es',k,'OVERRIDE ES']]);
   assert.ok(installLanguagePack([1,rows]));
   for(const k of keys)assert.equal(generatedValue(k,lang),original.es[k]);
   assert.equal(computeProductKey(generatedValue('commonGenericBrand',lang),'PLA',generatedValue('commonFilamentFallback',lang)),computeProductKey(original.es.commonGenericBrand,'PLA',original.es.commonFilamentFallback));
   assert.equal( generatedValue('notePrintPrefix',lang,{name:'Model'}),original.es.notePrintPrefix.replace('{name}','Model'));
   assert.ok(installLanguagePack([1,[]]));
   for(const input of ['Generic PLA @System','Anycubic PLA @Kobra','PLA']) {const a=parseGcodeSettingsId(input,lang),b=parseGcodeSettingsId(input,'es');assert.deepEqual(a,b);assert.equal(getSlotMappingKey(a.brand,a.material,'#112233'),getSlotMappingKey(b.brand,b.material,'#112233'));}
   assert.equal(formatJobName(['plate_1'],1,undefined,lang),formatJobName(['plate_1'],1,undefined,'es'));
   const job={jobName:'Placa 1',modelNames:['plate_1'],plateIndex:1};assert.equal(jobDisplayName(job,lang),t('generatedPlate',lang,{plate:1,suffix:''}));
   const note=generatedValue('notePrintPrefix',lang,{name:'Model'});assert.equal(usageDisplayNote({note,origin:'gcode',jobName:'Model'},lang),t('notePrintPrefix',lang,{name:'Model'}));assert.equal(usageDisplayNote({note,origin:'manual',jobName:'Model'},lang),note);
   assert.equal(slicerBrand('Anycubic',lang),'Anycubic');assert.equal(slicerBrand('Genérico',lang),t('commonGenericBrand',lang));
   for(const [raw,amount] of [['24,99',24.99],['89900',89900],['89.900',89900],['89\u202f900',89900],['',0]])assert.equal(parsePriceInput(raw,lang),amount);
   assert.equal(fmtMoney(89900,'COP',lang),fmtMoney(89900,'COP','es'));
   assert.ok(fmtMoney(24.99,'EUR',lang).includes('24,99'));
   assert.notEqual(fmtDate('2026-12-13',lang),'');
   for (const n of [0,1,2]) for(const k of ['shelfRollsCount','replenishOrdersCount','companionColorsCount']) {const key=n===1?k+'One':k;assert.ok(!t(key,lang,{count:n}).includes('{count}'));}
 }
 // Verify actual writers use the new helper and no schema/mapping algorithm is involved.
 const store=readFileSync(new URL('../../src/store/useStore.ts',import.meta.url),'utf8');
 for (const k of ['commonGenericBrand','commonFilamentFallback','defaultShelfLocation','commonCustomColorName','notePrintPrefix','noteFailedPrintPrefix'])assert.ok(store.includes(`generatedValue('${k}', lang`));
 console.log(`PASS ${count} actual catalog lookups; six locale registration, native labels, packs, formats, canonical values and G-code identity invariants; no React/SQL/Electron runtime.`);
}finally{installLanguagePack([1,[]]);}
