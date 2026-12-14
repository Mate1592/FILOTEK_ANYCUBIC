import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DEFAULT_CUSTOM_COLORS } from '../../src/shared/types.ts';
import { installLanguagePack, t } from '../../src/shared/i18nCatalog.ts';
import { paletteColorName, choosePresetName } from '../../src/lib/palette.ts';
import { sanitizeRoll, parsePriceInput } from '../../src/lib/roll.ts';
import { computeProductKey } from '../../src/lib/replenishment.ts';
const require = createRequire(import.meta.url);
const ts = require(process.env.TYPESCRIPT_PATH || 'typescript-legacy');
const base = new URL('../../', import.meta.url);
const read = (path) => readFileSync(new URL(path, base), 'utf8');
function ast(path) {
  const sf = ts.createSourceFile(path, read(path), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  assert.equal(sf.parseDiagnostics.length, 0);
  return sf;
}
function one(sf, predicate) {
  const hits = [];
  function walk(n) { if (predicate(n)) hits.push(n); ts.forEachChild(n, walk); }
  walk(sf); assert.equal(hits.length, 1, hits.map(n => n.getText(sf)).join('\n')); return hits[0];
}
const variable = (sf, name) => one(sf, n => ts.isVariableDeclaration(n) && n.name.getText(sf) === name).initializer;
function compile(sf, expr, names, values) {
  const js = ts.transpileModule(`const result = (${expr.getText(sf)});`, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText;
  return Function(...names, `${js}\nreturn result;`)(...values);
}
const editor = ast('src/components/spool/RollEditorModal.tsx');
const shopping = ast('src/components/shopping/ShoppingView.tsx');
// Las declaraciones con desestructuración se localizan por el primer nombre.
function state(sf, name) {
  const n = one(sf, n => ts.isVariableDeclaration(n) && ts.isArrayBindingPattern(n.name) && n.name.elements[0]?.getText(sf) === name);
  return n.initializer.arguments[0];
}
const preset = variable(editor, 'handleColorPreset');
const submit = variable(editor, 'handleSubmit');
const newForm = one(editor, n => ts.isObjectLiteralExpression(n) && n.properties.some(p => ts.isPropertyAssignment(p) && p.name.getText(editor) === 'colorName' && p.initializer.getText(editor).includes('firstSwatch')));
const shoppingPreset = one(shopping, n => ts.isArrowFunction(n) && n.body.getText(shopping).includes('setColorHex(p.hex)') && n.body.getText(shopping).startsWith('{') && n.body.getText(shopping).includes('setLabel('));
const addShopping = variable(shopping, 'handleAddCustom');
const moveOrder = variable(shopping, 'handleMoveToOrder');
const c1 = DEFAULT_CUSTOM_COLORS[0], c2 = DEFAULT_CUSTOM_COLORS[1];
const langs = ['es', 'en', 'it', 'pt'];
const fakeEvent = { preventDefault() {} };
const nowIso = () => '2026-12-13T00:00:00.000Z';
const todayIso = () => '2026-12-13';
const uid = () => 'fixture-id';
const key = r => computeProductKey(r.brand, r.material, r.colorName);
const expectedKey = computeProductKey('Bambu Lab', 'PLA', c1.name);
let checks = 0;
for (const lang of langs) {
  for (const pack of [false, true]) {
    assert.ok(installLanguagePack([1, pack ? [[lang, 'swatchCharcoalBlack', 'Override 007']] : []]));
    const common = { DEFAULT_CUSTOM_COLORS, paletteColorName, lang, todayIso, firstSwatch: c1 };
    const evaluate = (sf, node, ctx) => compile(sf, node, Object.keys(ctx), Object.values(ctx));
    const initial = evaluate(editor, state(editor, 'form'), common);
    assert.equal(initial.colorName, c1.name);
    let form = evaluate(editor, newForm, common);
    assert.equal(form.colorName, c1.name);
    assert.equal(key(form), expectedKey);
    const palette = DEFAULT_CUSTOM_COLORS;
    let nameSource = c1;
    const choose = p => evaluate(editor, preset, { form, nameSource, choosePresetName, palette, setNameSource: v => { nameSource = v; }, setForm: f => { form = f(form); } })(p);
    choose(c2); assert.equal(form.colorName, c2.name);
    choose(c1); assert.equal(form.colorName, c1.name);
    let saved;
    const save = mode => evaluate(editor, submit, { form, editor: { mode }, existingRoll: { id: 'existing' }, sanitizeRoll, saveRoll: async r => { saved = r; return true; }, openEditor() {} })(fakeEvent);
    await save('new'); assert.equal(key(saved), expectedKey);
    // La selección explícita de una muestra mantiene las reglas de Preview 1.
    for (const mode of ['edit', 'clone']) {
      for (const [oldName, expected] of [[c1.name, c2.name], ['', c2.name], ['Mi color', 'Mi color'], ['Nero carbone', 'Nero carbone']]) {
        form = { ...form, colorName: oldName, colorHex: c1.hex };
        nameSource = 'legacy';
        choose(c2); assert.equal(form.colorName, expected); assert.equal(form.colorHex, c2.hex);
        await save(mode); assert.equal(saved.colorName, expected); assert.equal(saved.colorHex, c2.hex);
        if (mode === 'edit') assert.equal(saved.id, 'existing'); else assert.notEqual(saved.id, 'existing');
        if (expected === c2.name) assert.equal(key(saved), computeProductKey('Bambu Lab', 'PLA', c2.name));
      }
    }
    form = { ...form, colorName: c1.name, colorHex: c1.hex };
    nameSource = 'legacy';
    const custom = { id: 'custom', name: 'Mi color', hex: c1.hex }; choose(custom); assert.equal(form.colorName, custom.name);
    assert.equal(paletteColorName(custom, lang), custom.name);
    assert.equal(paletteColorName(c1, lang), pack ? 'Override 007' : t('swatchCharcoalBlack', lang));
    let label = '', colorName = evaluate(shopping, state(shopping, 'colorName'), common), colorHex = c1.hex;
    assert.equal(colorName, c1.name);
    evaluate(shopping, shoppingPreset, { p: c1, label, setColorHex: v => { colorHex = v; }, setColorName: v => { colorName = v; }, setLabel: v => { label = v; }, setLabelPreset() {}, paletteColorName, lang })();
    assert.equal(label, c1.name); assert.equal(colorName, c1.name);
    let item, order;
    const ctx = { label, colorName, material: 'PLA', brand: 'Bambu Lab', colorHex, estimatedPrice: '20', lang, qty: 1, parsePriceInput, t: k => t(k, lang), uid, nowIso, upsertShopping: v => { item = v; }, toast() {}, setLabel() {}, setLabelPreset() {}, setEstimatedPrice() {}, setShowForm() {} };
    evaluate(shopping, addShopping, ctx)(fakeEvent); assert.equal(item.label, c1.name);
    await evaluate(shopping, moveOrder, { ...ctx, defaultDeliveryDays: 6, upsertOrder: async v => { order = v; }, deleteShopping: async () => {}, fmtDate: () => 'fixture' })(item);
    assert.equal(order.productKey, `Bambu Lab:::PLA:::${c1.name}`); assert.equal(key(order), expectedKey);
    checks++;
  }
}
assert.ok(installLanguagePack([1, []]));
console.log(`E1: ${checks} combinaciones idioma/paquete; fragmentos reales de formularios, guardado y pedido; sin montaje React.`);
