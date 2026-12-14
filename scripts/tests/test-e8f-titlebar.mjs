// Real Chromium layout with actual TitleBar JSX and generated Tailwind CSS.
// React/store/lucide and Window Controls Overlay are doubles, not Electron.
// Run: node scripts/test-e8f-titlebar.mjs
// Needs an already available Python Playwright + Chromium (no downloads).
// Optional: CHROMIUM, PYTHON, E8F_FONT_ASSETS (R2 overlay WOFF2 directory).
// Uses the existing project's TypeScript and Tailwind, or NODE_PATH offline tools.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const ts = require('typescript-legacy');
const tw = require('tailwindcss');
const twDir = dirname(dirname(require.resolve('tailwindcss')));
const source = readFileSync('src/components/layout/TitleBar.tsx', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
const main = readFileSync('electron/main.ts', 'utf8');
assert.match(main, /const MIN_W = 960;/);
assert.match(main, /const TITLEBAR_HEIGHT = 44;/);
assert.match(app, /\(e\.ctrlKey \|\| e\.metaKey\).*e\.key === 'n'/);
assert.match(app, /\(e\.ctrlKey \|\| e\.metaKey\).*e\.key === 'f'/);
assert.match(readFileSync('src/store/useStore.ts','utf8'), /focusSearch: \(\) => set\(\(s\) => \(\{ view: 'shelf', searchFocusTick: s\.searchFocusTick \+ 1 \}\)\)/);
assert.ok(!source.includes('^N'));
const transpile = ts.transpileModule(source, { fileName:'TitleBar.tsx', compilerOptions:{ jsx:ts.JsxEmit.ReactJSX, module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022 }, reportDiagnostics:true });
assert.equal(transpile.diagnostics.filter(d=>d.category===ts.DiagnosticCategory.Error).length,0);
let cssSource=readFileSync('src/index.css','utf8');
const fonts=process.env.E8F_FONT_ASSETS;
if(fonts) {
  const available=readdirSync(fonts);
  cssSource=cssSource.replace(/url\('@fontsource-variable\/[^/]+\/files\/([^']+)\.woff2'\)/g,(_,name)=>{
    const found=available.find(x=>x.startsWith(name+'-')&&x.endsWith('.woff2'));
    assert.ok(found,`Missing font ${name}`);
    return `url(data:font/woff2;base64,${readFileSync(join(fonts,found)).toString('base64')})`;
  });
} else cssSource=cssSource.replace(/@font-face\s*\{[^}]*\}/g,'');
const compiler=await tw.compile(cssSource,{loadStylesheet:async(id,base)=>{
  const path=id==='tailwindcss'?join(twDir,'index.css'):resolve(base,id);
  return {content:readFileSync(path,'utf8'),base:dirname(path),path};
}});
// Extract literal utility tokens from the JSX (including template/class branches).
const tokens=[...new Set(source.match(/[^\s"'`{}=<>]+/g)||[])];
const css=compiler.build(tokens);
assert.match(css,/container-type:\s*inline-size/);
assert.match(css,/@container \(width >= 1320px\)/);
assert.match(css,/@container \(width >= 1080px\)/);
const langs=Object.fromEntries(['es','en','it','pt','de','fr'].map(l=>[l,JSON.parse(readFileSync(`src/shared/locales/${l}.json`,'utf8'))]));
function browserTest(code, langs) {
  const failures=[];
  let cases=0, checks=0;
  const check=(condition,message)=>{checks++;if(!condition)failures.push(message);};
  const tabs={shelf:'tabShelf',stats:'tabStats',replenish:'tabReplenish',shopping:'tabShopping',inbox:'tabInbox',tools:'tabTools',settings:'tabSettings'};
  const host=document.getElementById('host');
  const state={}; let desktop, platform, lang, geo, effects, insets, lastRef, opens, width;
  const mockDoc={documentElement:{get clientWidth(){return width;}}};
  const mockNavigator={get windowControlsOverlay(){return geo;}};
  // Fake React creates actual DOM nodes, retaining the actual JSX, styles and handlers.
  function jsx(tag,props){
    if(typeof tag==='function')return tag(props||{});
    const el=document.createElement(tag);props=props||{};
    for(const [k,v] of Object.entries(props)) {
      if(v==null||k==='children'||k==='key')continue;
      if(k==='className')el.className=v;
      else if(k==='style')for(const [prop,val] of Object.entries(v))el.style[prop]=typeof val==='number'?val+'px':val;
      else if(k==='ref')v.current=el;
      else if(k==='onClick')el.addEventListener('click',v);
      else if(k==='onChange')el.addEventListener('input',v);
      else if(k==='value')el.value=v;
      else el.setAttribute(k,String(v));
    }
    function append(x){if(Array.isArray(x))x.forEach(append);else if(x instanceof Node)el.append(x);else if(x!==null&&x!==undefined&&typeof x!=='boolean')el.append(String(x));}
    append(props.children);return el;
  }
  const icons=new Proxy({}, {get:()=>({size,className})=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('width',String(size));el.setAttribute('height',String(size));if(className)el.setAttribute('class',className);return el;}});
  const useStore=selector=>selector(state);
  const req=id=>{
    if(id==='react/jsx-runtime')return {jsx,jsxs:jsx};
    if(id==='react')return {useEffect:f=>effects.push(f),useState:f=>[insets??f(),v=>{insets=v;}],useRef:()=>lastRef={current:null}};
    if(id==='lucide-react')return icons;
    if(id.endsWith('/useStore'))return {useStore,useUnreviewedGcodeCount:()=>state.badge};
    if(id.endsWith('/api'))return {isDesktop:desktop,api:{platform}};
    if(id.endsWith('/i18n'))return {useI18n:()=>({t:key=>langs[lang][key]})};
    throw Error(id);
  };
  let cleanup=[];
  function unmount(){cleanup.forEach(f=>f());cleanup=[];host.replaceChildren();}
  function render(runEffects=true){
    unmount(); effects=[];
    const exports={}; new Function('require','exports','navigator','document','__APP_VERSION__',code)(req,exports,mockNavigator,mockDoc,'2.1.0-preview.1');
    host.replaceChildren(exports.TitleBar());
    if(runEffects)cleanup=effects.map(f=>f()).filter(f=>typeof f==='function');
    return host.firstElementChild;
  }
  function setup(l,w,view,badge,mode){
    unmount(); lang=l;width=w;desktop=mode!=='browser';platform=mode==='mac'?'darwin':desktop?'win32':'browser';insets=undefined;opens=[];
    host.style.width=w+'px';
    Object.assign(state,{view,badge,query:'',searchFocusTick:0,setView:v=>state.view=v,setQuery:v=>state.query=v,openEditor:v=>opens.push(v)});
    geo=undefined;
    if(mode==='native'||mode==='wide'||mode==='mac'){
      geo=new EventTarget();geo.visible=true;geo.left=mode==='mac'?78:0;geo.right=mode==='mac'?0:mode==='wide'?210:138;
      geo.getTitlebarAreaRect=()=>({x:geo.left,width:width-geo.left-geo.right,right:width-geo.right});
    }
    render();return render();
  }
  function inspect(header,mode,view,badge,ctx){
    cases++;
    const safeL=mode==='mac'?78:0, safeR=mode==='native'?138:mode==='wide'?210:mode==='fallback'?180:0;
    const boxes=[...header.querySelectorAll('button,input')];
    const rect=header.getBoundingClientRect();const nav=header.querySelector('nav');const navrect=nav.getBoundingClientRect();
    check(header.scrollWidth<=header.clientWidth+1,ctx+' header horizontal overflow');
    check(navrect.left>=rect.left+safeL+11 && navrect.right<=rect.right-safeR-11,ctx+' nav outside safe area');
    for(const b of boxes){const r=b.getBoundingClientRect();check(r.width>0&&r.height>0&&r.left>=rect.left+safeL+11&&r.right<=rect.right-safeR-11&&r.top>=rect.top&&r.bottom<=rect.bottom,ctx+' command outside safe area '+b.title);check(b.scrollWidth<=b.clientWidth+1,ctx+' command clips '+b.title);check(!!b.getAttribute('aria-label')&&!!b.title,ctx+' accessible label missing');}
    const buttons=[...nav.querySelectorAll('button')];
    check(buttons.length===7,ctx+' missing navigation command');
    check(buttons.filter(b=>b.getAttribute('aria-current')==='page').length===1,ctx+' active navigation');
    check(getComputedStyle(nav.querySelector('[aria-current="page"] span')).display!=='none',ctx+' hidden active label');
    const fresh=header.querySelector('button[aria-keyshortcuts$="+N"]');
    check(fresh.textContent.includes(mode==='mac'?'Cmd+N':'Ctrl+N'),ctx+' shortcut');
    check(fresh.textContent.includes(langs[lang].newRoll),ctx+' new label');
    const actionRect=fresh.parentElement.getBoundingClientRect();
    check(navrect.right<=actionRect.left+0.1,ctx+' nav/actions overlap');
    const input=header.querySelector('input');
    check(!!input===(view==='shelf'),ctx+' search visibility');
    if(input){check(input.getBoundingClientRect().width>=112,ctx+' search too narrow');check(input.getBoundingClientRect().right<=fresh.getBoundingClientRect().left,ctx+' search overlaps action');}
    const badgeNode=nav.querySelector('[data-testid="tab-inbox"] span:nth-of-type(2)');
    check(badge>0?badgeNode?.textContent===String(badge):!badgeNode,ctx+' badge missing or wrong');
    const usable=width-safeL-safeR-24;
    if(usable>=(view==='shelf'?1320:1080))check(buttons.every(b=>getComputedStyle(b.querySelector('span')).display!=='none'),ctx+' expanded labels missing');
  }
  for(const l of Object.keys(langs))for(const w of [960,1024,1216,1366,1440,1600,1920])for(const mode of ['fallback','native','wide','mac','browser'])for(const view of Object.keys(tabs)){
    const badge=1234; const ctx=[l,w,mode,view].join('/');
    try {inspect(setup(l,w,view,badge,mode),mode,view,badge,ctx);}catch(e){failures.push(ctx+' '+e.stack);}
  }
  // Actual handlers with store double; every view remains reachable at minimum.
  for(const l of Object.keys(langs)){
    let h=setup(l,960,'shelf',0,'fallback');inspect(h,'fallback','shelf',0,l+'/zero');
    for(const view of Object.keys(tabs)){h.querySelector(`[data-testid="tab-${view}"]`).click();check(state.view===view,l+' nav handler '+view);h=render();}
    h.querySelector('button[aria-keyshortcuts$="+N"]').click();check(opens.length===1&&opens[0].mode==='new',l+' new handler');
    state.view='shelf';state.searchFocusTick++;h=render();const input=h.querySelector('input');check(document.activeElement===input,l+' search focus effect');input.value='PETG';input.dispatchEvent(new Event('input',{bubbles:true}));check(state.query==='PETG',l+' search change');
  }
  // Event-driven native geometry changes and invalid/hidden fallback.
  let h=setup('fr',960,'shelf',1234,'native');geo.right=210;geo.dispatchEvent(new Event('geometrychange'));h=render();inspect(h,'wide','shelf',1234,'resize-geometry');
  geo.visible=false;geo.dispatchEvent(new Event('geometrychange'));h=render();inspect(h,'fallback','shelf',1234,'overlay-hidden');
  geo.visible=true;geo.right=138;geo.dispatchEvent(new Event('geometrychange'));h=render();inspect(h,'native','shelf',1234,'overlay-restored');
  geo.getTitlebarAreaRect=()=>({x:0,width:0,right:0});geo.dispatchEvent(new Event('geometrychange'));h=render();inspect(h,'fallback','shelf',1234,'overlay-invalid');
  // Leave the actual DOM ready for a Playwright keyboard traversal at 960px.
  setup('fr',960,'shelf',1234,'fallback');
  window.e8fState=state;window.e8fOpens=opens;
  document.getElementById('result').textContent=JSON.stringify({cases,checks,failures:failures.slice(0,100),failureCount:failures.length});
}
const dir=mkdtempSync(join(tmpdir(),'e8f-titlebar-'));
try {
 const path=join(dir,'test.html');
 // Wait for the actual variable fonts, if supplied, before taking layout measurements.
 const script=`(async()=>{await Promise.all([document.fonts.load('500 12px "Inter Variable"','Étagère Réapprovisionnement Paramètres Estatísticas Einstellungen'),document.fonts.load('800 14px "Bricolage Grotesque Variable"','Filoteca'),document.fonts.load('400 9px "JetBrains Mono Variable"','Ctrl+N Cmd+N 1234')]);await document.fonts.ready;(${browserTest.toString()})(${JSON.stringify(transpile.outputText)},${JSON.stringify(langs)});})().catch(e=>{document.getElementById('result').textContent=JSON.stringify({error:e.stack})})`;
 writeFileSync(path,`<!doctype html><meta charset="utf-8"><style>${css}</style><div id="host"></div><pre id="result">PENDING</pre><script>${script.replace(/<\/script/gi,'<\\/script')}</script>`);
 const driver=String.raw`import json, os, sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM','/usr/lib/chromium/chromium'),headless=True,args=['--no-sandbox','--disable-dev-shm-usage','--disable-background-networking'])
    page=browser.new_page(viewport={'width':2560,'height':800},offline=True)
    page.route('**/*',lambda route: route.abort())
    page.set_content(open(sys.argv[1],encoding='utf-8').read(),wait_until='domcontentloaded',timeout=20000)
    page.wait_for_function("document.getElementById('result').textContent !== 'PENDING'",timeout=90000)
    result=json.loads(page.locator('#result').text_content())
    if not result.get('error') and result.get('failureCount') == 0:
        names=[]
        for i in range(9):
            page.keyboard.press('Tab')
            names.append(page.evaluate("document.activeElement.getAttribute('aria-label')"))
        expected=['Étagère','Statistiques','Réapprovisionnement','Achats','File du slicer (1234)','Outils','Paramètres','Rechercher des bobines (couleur, marque, matériau)…','Nouvelle bobine']
        if names != expected: result['failures'].append('keyboard Tab sequence '+str(names))
        else:
            page.keyboard.press('Enter')
            if page.evaluate('window.e8fOpens.length===1 && window.e8fOpens[0].mode==="new"') is not True: result['failures'].append('keyboard Enter new spool')
            page.locator('[data-testid=tab-replenish]').focus()
            page.keyboard.press('Space')
            if page.evaluate('window.e8fState.view') != 'replenish': result['failures'].append('keyboard Space navigation')
        result['keyboardTabSequence']=names
        result['failureCount']=len(result['failures'])
        result['checks']+=11
    print(json.dumps(result,ensure_ascii=False))
    browser.close()
`;
 const run=spawnSync(process.env.PYTHON||'python',['-c',driver,path],{encoding:'utf8',timeout:110000,maxBuffer:40*1024*1024});
 assert.equal(run.status,0,run.error?.message||run.stderr);
 const data=JSON.parse(run.stdout);assert.ok(!data.error,data.error);
 console.log(JSON.stringify({typescript:ts.version,tailwind:JSON.parse(readFileSync(join(twDir,'package.json'),'utf8')).version,fonts:fonts?'R2 WOFF2':'system fallback',...data},null,2));
 assert.equal(data.failureCount,0);
}finally{rmSync(dir,{recursive:true,force:true});}
