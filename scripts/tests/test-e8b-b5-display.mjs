import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as types from '../../src/shared/types.ts';
import * as palette from '../../src/lib/palette.ts';
import * as catalog from '../../src/shared/i18nCatalog.ts';
import * as roll from '../../src/lib/roll.ts';
import { computeProductKey } from '../../src/lib/replenishment.ts';

// Ejecuta el componente real con dobles de hooks/JSX/store, sin DOM ni escritura real.
const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript-legacy');
const source = readFileSync(new URL('../../src/components/shopping/ShoppingView.tsx', import.meta.url), 'utf8');
const baseline = process.env.B5_R2_SOURCE ? readFileSync(process.env.B5_R2_SOURCE, 'utf8') : null;
const { DEFAULT_CUSTOM_COLORS: presets } = types;
const keys = ['swatchCharcoalBlack','swatchSnowWhite','swatchMachineGray','swatchLavaRed','swatchCobaltBlue','swatchNeonGreen','swatchFireOrange','swatchSunYellow','swatchSilkGold','swatchRoyalPurple','swatchPastelPink','swatchNaturalNeutral'];
const languages = ['es','en','it','pt','de','fr'];
const [black, white] = presets;
const fixedTime = '2026-12-13T00:00:00.000Z';
class FixedDate extends Date {
  constructor(...args) { super(...(args.length ? args : [fixedTime])); }
  static now() { return Date.parse(fixedTime); }
}
function compile(text) {
  const out = ts.transpileModule(text, {fileName:'ShoppingView.tsx',reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}});
  assert.deepEqual(out.diagnostics, []);
  return Function('require','exports','Date',out.outputText);
}
const compiled = compile(source);
const oldCompiled = baseline && compile(baseline);
const clone = v => structuredClone(v);
function harness(run, initialLang, customColors, initialShopping = [], initialOrders = []) {
  let lang = initialLang, slots = [], cursor = 0, tree, nextId=0;
  const events = [];
  const state = {
    rolls: [], shopping: clone(initialShopping), orders: clone(initialOrders),
    settings:{currency:'EUR',lowThreshold:200,criticalThreshold:50,defaultDeliveryDays:6,customColors},
    upsertShopping(v) {events.push(['shopping',clone(v)]);state.shopping=[...state.shopping.filter(i=>i.id!==v.id),clone(v)];},
    async upsertOrder(v) {events.push(['order',clone(v)]);state.orders.push(clone(v));},
    async deleteShopping(id) {events.push(['delete',id]);state.shopping=state.shopping.filter(i=>i.id!==id);},
    toast(v) {events.push(['toast',clone(v)]);},
    convertShoppingToRoll(v) {events.push(['convert',clone(v)]);},
    markOrderReceived(v) {events.push(['received',clone(v)]);},
    deleteOrder(v) {events.push(['deleteOrder',v]);},
  };
  const tr = (k,v) => catalog.t(k,lang,v);
  const jsx = (type,props) => ({type,props});
  const hooks = {useState(init) {const i=cursor++; if(!(i in slots)) slots[i]=typeof init==='function'?init():init; return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},useMemo(fn){return fn();}};
  const modules = {'react':hooks,'react/jsx-runtime':{jsx,jsxs:jsx},'lucide-react':new Proxy({},{get:(_,key)=>String(key)}),'../../lib/palette':palette,'../../shared/types':types,'../../lib/i18n':{useI18n:()=>({lang,t:tr})},'../../shared/i18nCatalog':catalog,'../../store/useStore':{useStore:fn=>fn(state)},'../../lib/roll':{...roll,uid:()=>`fixture-${++nextId}`,nowIso:()=>fixedTime}};
  const exports = {}; run(id=>{assert.ok(Object.hasOwn(modules,id),id);return modules[id];},exports,FixedDate);
  const render = () => {cursor=0;tree=exports.ShoppingView();};
  function walk(n) {if(Array.isArray(n))return n.flatMap(walk);if(!n||typeof n!=='object')return [];return [n,...walk(n.props?.children)];}
  function text(n) {if(Array.isArray(n))return n.map(text).join('');if(n==null||typeof n==='boolean')return '';if(typeof n==='object')return text(n.props?.children);return String(n);}
  const find = fn => {const a=walk(tree).filter(fn);assert.equal(a.length,1,`expected one element, got ${a.length}`);return a[0];};
  const button = k => find(n=>n.type==='button'&&text(n)===tr(k));
  const input = k => find(n=>n.type==='input'&&n.props.placeholder===tr(k));
  const press = n=>{n.props.onClick();render();};
  const change = (n,v)=>{n.props.onChange({target:{value:v}});render();};
  render();
  return {state,events,open:()=>press(button('shoppingAddFilamentBtn')),close:()=>press(button('actionCancel')),reopen:()=>{press(button('actionCancel'));press(button('shoppingAddFilamentBtn'));},remount:()=>{slots=[];render();},language:v=>{lang=v;render();},caption:()=>text(find(n=>n.type==='span'&&n.props.className==='text-[11px] text-muted font-mono'&&text(n).includes(' (#'))),label:()=>input('shoppingFieldLabelPlaceholder').props.value,price:()=>input('shoppingFieldEstPricePlaceholder').props.value,typeLabel:v=>change(input('shoppingFieldLabelPlaceholder'),v),typePrice:v=>change(input('shoppingFieldEstPricePlaceholder'),v),typeHex:v=>change(find(n=>n.type==='input'&&n.props.placeholder==='#RRGGBB'),v),select:p=>press(find(n=>n.type==='button'&&n.props.title===`${palette.paletteColorName(p,lang)} (${p.hex})`)),submit:()=>{find(n=>n.type==='form').props.onSubmit({preventDefault(){}});render();},move:async()=>{await find(n=>n.type==='button'&&n.props.title===tr('shoppingMoveToOrderTitle')).props.onClick();render();},tab:k=>press(find(n=>n.type==='button'&&Array.isArray(n.props.children)&&n.props.children.some(c=>c?.type==='span'&&text(c)===tr(k)))),texts:()=>walk(tree).map(text),render};
}
const counts={};
const pass = k=>counts[k]=(counts[k]||0)+1;
const caption = (name,hex)=>`${name} (${hex})`;
const customized = [
  {id:'custom-same-hex',name:'Mi negro exclusivo',hex:black.hex},
  {...black,id:'custom-same-name',name:black.name},
  {...black,name:'Mi negro editado'},
  {...black,hex:'#123456'},
];
try {
 for(const lang of languages) for(const override of [false,true]) {
  assert.ok(catalog.installLanguagePack([1,override?keys.map((k,i)=>[lang,k,`B5 override ${i}`]):[]]));
  const tr = k=>catalog.t(k,lang);
  const h=harness(compiled,lang,presets); h.open();
  assert.equal(h.caption(),caption(tr(keys[0]),black.hex));assert.equal(h.label(),'');assert.equal(h.price(),'');pass('default');
  for(const [i,p] of presets.entries()) {h.select(p);assert.equal(h.caption(),caption(tr(keys[i]),p.hex));pass('preset');}
  h.select(black);for(const l of languages){h.language(l);assert.equal(h.caption(),caption(catalog.t(keys[0],l),black.hex));pass('live language');}h.language(lang);
  h.reopen();assert.equal(h.caption(),caption(tr(keys[0]),black.hex));pass('reopen');
  h.remount();h.open();assert.equal(h.caption(),caption(tr(keys[0]),black.hex));pass('remount');
  for(const p of customized){const v=harness(compiled,lang,[p]);v.open();v.select(p);assert.equal(v.caption(),caption(p.name,p.hex));assert.equal(v.label(),p.name);v.language(languages[(languages.indexOf(lang)+1)%6]);assert.equal(v.caption(),caption(p.name,p.hex));assert.equal(v.label(),p.name);v.reopen();assert.equal(v.caption(),caption(p.name,p.hex));pass('custom');}
  for(const name of [tr(keys[0]),black.name,'Mi etiqueta manual']) {
    const v=harness(compiled,lang,presets);v.open();v.typeLabel(name);v.select(white);assert.equal(v.label(),name);assert.equal(v.caption(),caption(tr(keys[1]),white.hex));v.typeHex('#abcdef');assert.equal(v.caption(),caption(tr(keys[1]),'#abcdef'));v.typeHex(black.hex);assert.equal(v.caption(),caption(tr(keys[1]),black.hex));assert.equal(v.label(),name);v.submit();assert.equal(v.state.shopping[0].label,name);assert.equal(v.state.shopping[0].colorHex,black.hex);assert.equal(v.state.shopping[0].estimatedPrice,undefined);pass('manual/HEX');
  }
  const cases=[{p:black},{p:white,second:black},{p:black,manual:tr(keys[0])},{p:customized[0],price:lang==='en'?'24.99':'24,99'},{p:customized[1]},{p:customized[2]},{p:customized[3],price:'0'},{p:white,hex:black.hex}];
  for(const c of cases){
    const run=async engine=>{const paletteSet=presets.includes(c.p)?presets:[c.p];const v=harness(engine,lang,paletteSet);v.open();v.select(c.p);if(c.second)v.select(c.second);if(c.manual!==undefined)v.typeLabel(c.manual);if(c.hex)v.typeHex(c.hex);if(c.price!==undefined)v.typePrice(c.price);v.submit();const item=clone(v.state.shopping[0]);await v.move();const order=clone(v.state.orders[0]);return {item,order,events:v.events};};
    const result=await run(compiled);const expectedName=c.manual??c.p.name;const expectedHex=c.hex??c.second?.hex??c.p.hex;
    assert.equal(result.item.label,expectedName);assert.equal(result.item.colorHex,expectedHex);assert.equal(result.item.id,'fixture-1');assert.equal(result.item.estimatedPrice,c.price&&c.price!=='0'?24.99:undefined);
    assert.equal(result.order.colorName,expectedName);assert.equal(result.order.colorHex,expectedHex);assert.equal(result.order.id,'fixture-2');assert.equal(result.order.productKey,`Anycubic:::PLA:::${expectedName}`);assert.equal(computeProductKey(result.order.brand,result.order.material,result.order.colorName),computeProductKey('Anycubic','PLA',expectedName));
    if(oldCompiled)assert.deepEqual(result,await run(oldCompiled));pass('payload/order');
  }
  const legacy={id:'legacy',label:black.name,brand:'Anycubic',material:'PLA',colorHex:black.hex,qty:1,done:false,createdAt:fixedTime,sourceRollId:null};
  const legacyOrder={id:'legacy-order',brand:'Anycubic',material:'PLA',colorName:black.name,colorHex:black.hex,productKey:`Anycubic:::PLA:::${black.name}`,orderedAt:fixedTime,expectedArrival:fixedTime,received:false};
  const v=harness(compiled,lang,presets,[legacy],[legacyOrder]);assert.ok(v.texts().includes(legacy.label));v.language(languages[(languages.indexOf(lang)+1)%6]);assert.ok(v.texts().includes(legacy.label));v.tab('shoppingTabOrders');assert.ok(v.texts().includes(legacyOrder.colorName));v.language(lang);assert.ok(v.texts().includes(legacyOrder.colorName));assert.deepEqual(v.state.shopping,[legacy]);assert.deepEqual(v.state.orders,[legacyOrder]);assert.deepEqual(v.events,[]);pass('legacy');
 }
 console.log('B5 PASS',JSON.stringify(counts),'total='+Object.values(counts).reduce((a,b)=>a+b,0),`R2 comparison=${oldCompiled?'YES':'not supplied'}`);
 console.log('Componente TSX real transpilado, hooks/JSX/store simulados; sin DOM, React montado, SQL ni Electron.');
} finally {catalog.installLanguagePack([1,[]]);}
