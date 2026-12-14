import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DEFAULT_CUSTOM_COLORS } from '../../src/shared/types.ts';
import { installLanguagePack, t, generatedValue } from '../../src/shared/i18nCatalog.ts';
import { choosePresetName, paletteColorName } from '../../src/lib/palette.ts';
import { sanitizeRoll, parsePriceInput, todayIso } from '../../src/lib/roll.ts';
import { computeProductKey } from '../../src/lib/replenishment.ts';
import { rollsToCsv, parseRollsCsv } from '../../src/lib/export.ts';
const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript-legacy');
const read = p => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
function ast(path) {
  const sf = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true,
    path.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  assert.equal(sf.parseDiagnostics.length, 0);
  return sf;
}
function one(sf, predicate) {
  const hits = [];
  function walk(n) { if (predicate(n)) hits.push(n); ts.forEachChild(n, walk); }
  walk(sf); assert.equal(hits.length, 1, hits.map(n => n.getText(sf)).join('\n'));
  return hits[0];
}
const variable = (sf, name) => one(sf, n => ts.isVariableDeclaration(n) && n.name.getText(sf) === name).initializer;
const state = (sf, name) => one(sf, n => ts.isVariableDeclaration(n) && ts.isArrayBindingPattern(n.name) && n.name.elements[0]?.getText(sf) === name).initializer.arguments[0];
function compile(sf, expr, ctx) {
  const js = ts.transpileModule(`const result = (${expr.getText(sf)});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  return Function(...Object.keys(ctx), `${js}\nreturn result;`)(...Object.values(ctx));
}
const editor = ast('src/components/spool/RollEditorModal.tsx');
const shopping = ast('src/components/shopping/ShoppingView.tsx');
const store = ast('src/store/useStore.ts');
const init = one(editor, n => ts.isCallExpression(n) && n.expression.getText(editor) === 'useEffect').arguments[0];
const preset = variable(editor, 'handleColorPreset');
const display = variable(editor, 'displayName');
const submit = variable(editor, 'handleSubmit');
const close = variable(editor, 'closeEditor').arguments[0];
const manualName = one(editor, n => ts.isArrowFunction(n) && n.body.getText(editor).includes("setNameSource('manual')"));
const priceChange = one(editor, n => ts.isArrowFunction(n) && n.body.getText(editor).includes('setRawPrice(e.target.value)'));
const shoppingPreset = one(shopping, n => ts.isArrowFunction(n) && ts.isBlock(n.body) && n.body.getText(shopping).includes('setColorHex(p.hex)'));
const shoppingManual = one(shopping, n => ts.isArrowFunction(n) && n.body.getText(shopping).includes('setLabel(e.target.value)'));
const shoppingLabel = one(shopping, n => ts.isConditionalExpression(n) && n.getText(shopping) === 'labelPreset ? paletteColorName(labelPreset, lang) : label');
const addShopping = variable(shopping, 'handleAddCustom');
const moveOrder = variable(shopping, 'handleMoveToOrder');
const restore = one(store, n => ts.isMethodDeclaration(n) && n.name.getText(store) === 'replaceAll');
const c1 = DEFAULT_CUSTOM_COLORS[0], c2 = DEFAULT_CUSTOM_COLORS[1];
const swatchKeys = ['swatchCharcoalBlack','swatchSnowWhite','swatchMachineGray','swatchLavaRed','swatchCobaltBlue','swatchNeonGreen','swatchFireOrange','swatchSunYellow','swatchSilkGold','swatchRoyalPurple','swatchPastelPink','swatchNaturalNeutral'];
const event = { preventDefault() {} };
const input = value => ({ target: { value } });
const key = r => computeProductKey(r.brand, r.material, r.colorName);
const custom = { id: 'my-color', name: 'Mi color personalizado', hex: c1.hex };
const editedStandard = { ...c1, hex: '#123456' };
const renamedStandard = { ...c1, name: 'Mi negro' };
const old = sanitizeRoll({ id: 'old', brand: 'Bambu Lab', material: 'PLA', colorName: c1.name,
  colorHex: c1.hex, initialWeight: 1000, remainingWeight: 600, price: 37.25, shippingCost: 1.5, taxCost: 2 });
const counts = {};
function test(group, fn) { return Promise.resolve().then(fn).then(() => { counts[group] = (counts[group] || 0) + 1; }); }
for (const lang of ['es','en','it','pt','de','fr']) for (const pack of [false,true]) {
  assert.ok(installLanguagePack([1, pack ? swatchKeys.map((k,i) => [lang,k,`Override E8B ${i}`]) : []]));
  const tr = (k,v) => t(k,lang,v);
  let form, nameSource, rawPrice, rawShipping, rawTax, saved, closed, calls, mode, existingRoll, palette;
  const setters = {
    setForm: f => { form = typeof f === 'function' ? f(form) : f; },
    setNameSource: v => { nameSource = v; }, setManagingPalette() {},
    setRawPrice: v => { rawPrice = v; }, setRawShipping: v => { rawShipping = v; }, setRawTax: v => { rawTax = v; },
  };
  function open(m, row=null, customColors=DEFAULT_CUSTOM_COLORS) {
    mode=m; existingRoll=row; palette=customColors.length ? customColors : DEFAULT_CUSTOM_COLORS;
    saved=undefined; closed=false; calls=0;
    compile(editor,init,{editor: m ? {mode:m} : null,existingRoll,customColors,DEFAULT_CUSTOM_COLORS,todayIso,...setters})();
  }
  const shown = (language=lang) => compile(editor,display,{form,nameSource,lang:language,paletteColorName});
  const choose = p => compile(editor,preset,{form,nameSource,palette,choosePresetName,...setters})(p);
  const typeName = value => compile(editor,manualName,{form,...setters})(input(value));
  const typePrice = value => compile(editor,priceChange,{lang,parsePriceInput,...setters})(input(value));
  const save = async (ok=true) => compile(editor,submit,{form,editor:{mode},existingRoll,sanitizeRoll,
    saveRoll:async r=>{saved=r;calls++;return ok;},openEditor:v=>{assert.equal(v,null);closed=true;}})(event);
  await test('initial/new', async () => {
    const initial=compile(editor,state(editor,'form'),{DEFAULT_CUSTOM_COLORS,todayIso});
    assert.equal(initial.price,0); assert.equal(compile(editor,state(editor,'rawPrice'),{}),'');
    open('new'); assert.equal(form.colorName,c1.name); assert.equal(shown(),t(swatchKeys[0],lang));
    assert.equal(form.price,0); assert.equal(rawPrice,''); assert.equal(form.location,'');
    for (const other of ['es','en','it','pt','de','fr']) assert.equal(shown(other),t(swatchKeys[0],other));
    await save(); assert.equal(saved.price,0); assert.equal(key(saved),key(old)); assert.ok(closed);
  });
  for (const [i,p] of DEFAULT_CUSTOM_COLORS.entries()) await test('standard swatch', async () => {
    open('new'); choose(p); assert.equal(form.colorName,p.name); assert.equal(shown(),t(swatchKeys[i],lang));
    await save(); assert.equal(saved.colorName,p.name); assert.equal(saved.colorHex,p.hex);
    assert.equal(key(saved),computeProductKey('Bambu Lab','PLA',p.name));
  });
  for (const p of [custom,editedStandard,renamedStandard,{...c1,id:'different-id'}]) await test('custom/modified',async()=>{
    open('new',null,[p]); assert.equal(shown(),p.name); assert.equal(form.colorName,p.name);
    await save(); assert.equal(saved.colorName,p.name); assert.equal(saved.colorHex,p.hex);
    open('new'); choose(p); assert.equal(shown(),p.name); await save(); assert.equal(saved.colorName,p.name);
  });
  for (const m of ['new','edit','clone']) {
    for (const name of [t(swatchKeys[0],lang),c1.name,'Mi color libre']) await test('free name',async()=>{
      open(m,m==='new'?null:old); typeName(name); assert.equal(shown(),name); choose(c2);
      assert.equal(shown(),name); assert.equal(form.colorHex,c2.hex); await save(); assert.equal(saved.colorName,name);
      assert.equal(key(saved),computeProductKey('Bambu Lab','PLA',name));
    });
    await test('blank then preset',async()=>{open(m,m==='new'?null:old);typeName('');choose(c2);assert.equal(shown(),t(swatchKeys[1],lang));await save();assert.equal(saved.colorName,c2.name);});
  }
  for (const m of ['edit','clone']) await test('legacy/clone',async()=>{
    open(m,old); assert.equal(shown(),c1.name); assert.equal(form.price,old.price); assert.equal(rawPrice,'37.25');
    await save(); assert.equal(saved.price,old.price); assert.equal(saved.shippingCost,old.shippingCost);assert.equal(saved.taxCost,old.taxCost);
    assert.equal(key(saved),key(old)); assert.equal(saved.id===old.id,m==='edit');
    open(m,old);choose(c2);assert.equal(shown(),t(swatchKeys[1],lang));await save();assert.equal(saved.colorName,c2.name);
    open(m,{...old,colorName:'Mi nombre legacy'});choose(c2);assert.equal(shown(),'Mi nombre legacy');await save();assert.equal(saved.colorName,'Mi nombre legacy');
  });
  for (const [raw,amount] of [['',0],['0',0],['24',24],[lang==='en'?'24.99':'24,99',24.99],[lang==='en'?'1,234.50':'1.234,50',1234.5],['-3',0]]) await test('price parsing',async()=>{
    open('new');typePrice(raw);assert.equal(rawPrice,raw);assert.equal(form.price,amount);await save();assert.equal(saved.price,amount);
  });
  await test('cancel/reopen/failed save',async()=>{
    open('new');typeName('Unsaved');typePrice('72');compile(editor,close,{openEditor:v=>{assert.equal(v,null);closed=true;}})();assert.equal(calls,0);assert.ok(closed);
    open('new');assert.equal(form.colorName,c1.name);assert.equal(rawPrice,'');await save(false);assert.equal(calls,1);assert.equal(closed,false);
    open('edit',old);assert.equal(shown(),old.colorName);assert.equal(form.price,old.price);
  });
  await test('CSV and sanitized fallback',async()=>{
    for(const name of [c1.name,t(swatchKeys[0],lang),'Sin nombre','Mi color libre']){
      const row=sanitizeRoll({...old,colorName:name});const imported=parseRollsCsv(rollsToCsv([row]));assert.equal(imported.length,1);
      assert.equal(imported[0].colorName,name);assert.equal(imported[0].price,old.price);assert.equal(key(imported[0]),key(row));
    }
    const fallback=sanitizeRoll({...old,brand:'',colorName:''});assert.equal(fallback.brand,'Sin marca');assert.equal(fallback.colorName,'Sin nombre');
  });
  await test('restore fragment mock',async()=>{
    const bundle={rolls:[old],usage:[],shopping:[],orders:[],gcodeJobs:[]};let state={...bundle,rolls:[],settings:{language:lang},toast(){}},persisted;
    const methodSource=restore.getText(store).replace(/^async replaceAll\(d\)/,'async function(d)');
    const js=ts.transpileModule(`const result = (${methodSource});`,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;
    const fn=Function('get','set','api','persist',`${js}\nreturn result;`)(()=>state,v=>{state={...state,...v};},{db:{replaceAll:async d=>{persisted=d;return {ok:true};}}},async p=>(await p).ok);
    assert.equal(await fn(bundle),true);assert.deepEqual(state.rolls,[old]);assert.deepEqual(persisted.rolls,[old]);
  });
  await test('shopping label and order',async()=>{
    let label='',labelPreset=null,colorName=c1.name,colorHex=c1.hex,item,order,estimatedPrice='';
    const setLabel=v=>{label=v;},setLabelPreset=v=>{labelPreset=v;};
    const swatch=p=>compile(shopping,shoppingPreset,{p,label,setLabel,setLabelPreset,setColorHex:v=>{colorHex=v;},setColorName:v=>{colorName=v;}})();
    const shownLabel=()=>compile(shopping,shoppingLabel,{label,labelPreset,paletteColorName,lang});
    const typeLabel=v=>compile(shopping,shoppingManual,{setLabel,setLabelPreset})(input(v));
    assert.equal(compile(shopping,state(shopping,'estimatedPrice'),{}),'');
    swatch(c1);assert.equal(label,c1.name);assert.equal(shownLabel(),t(swatchKeys[0],lang));
    swatch(c2);assert.equal(label,c1.name);assert.equal(colorName,c2.name);assert.equal(shownLabel(),t(swatchKeys[0],lang));
    const ctx=()=>({label,colorName,material:'PLA',brand:'Bambu Lab',colorHex,estimatedPrice,lang,qty:1,parsePriceInput,generatedValue,t:tr,uid:()=> 'fixture',nowIso:()=> '2026-12-13T00:00:00.000Z',upsertShopping:v=>{item=v;},toast(){},setLabel,setLabelPreset,setEstimatedPrice:v=>{estimatedPrice=v;},setShowForm(){}});
    compile(shopping,addShopping,ctx())(event);assert.equal(item.label,c1.name);assert.equal(item.estimatedPrice,undefined);assert.equal(labelPreset,null);
    await compile(shopping,moveOrder,{...ctx(),defaultDeliveryDays:6,upsertOrder:async v=>{order=v;},deleteShopping:async()=>{},fmtDate:()=> 'fixture'})(item);
    assert.equal(order.productKey,`Bambu Lab:::PLA:::${c1.name}`);assert.equal(key(order),key(old));
    swatch(c1);typeLabel(t(swatchKeys[0],lang));swatch(c2);assert.equal(labelPreset,null);assert.equal(shownLabel(),t(swatchKeys[0],lang));
    compile(shopping,addShopping,ctx())(event);assert.equal(item.label,t(swatchKeys[0],lang));
    swatch(custom);assert.equal(shownLabel(),custom.name);
    estimatedPrice=lang==='en'?'24.99':'24,99';
    compile(shopping,addShopping,ctx())(event);assert.equal(item.estimatedPrice,24.99);assert.equal(estimatedPrice,'');
    swatch(c1);estimatedPrice='0';compile(shopping,addShopping,ctx())(event);assert.equal(item.estimatedPrice,undefined);assert.equal(estimatedPrice,'');
  });
}
assert.ok(installLanguagePack([1,[]]));
console.log('E8B PASS',JSON.stringify(counts), 'total='+Object.values(counts).reduce((a,b)=>a+b,0));
console.log('Fragmentos AST reales y módulos puros; persistencia, React y restore con dobles de prueba, sin montaje ni SQL.js.');
