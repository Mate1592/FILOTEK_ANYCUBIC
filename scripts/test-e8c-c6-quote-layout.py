#!/usr/bin/env python3
"""Prueba de layout C6 con Chromium real y JSX extraído (no monta React/Electron).
Uso: NODE_PATH=$(npm root -g) python scripts/test-e8c-c6-quote-layout.py --baseline-ref HEAD
En integración, indicar el ref R2 exacto. Usa TypeScript/Tailwind disponibles,
Playwright Python y Chromium ya instalado, sin descargar dependencias.
"""
import argparse
import json
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
JS = r'''
const fs = require('fs'), path = require('path'), cp = require('child_process'), assert = require('assert/strict');
const ts = require('typescript'), tw = require('tailwindcss');
const file = 'src/components/tools/QuoteCalculatorTool.tsx';
const old = cp.execFileSync('git',['show',process.argv[1]+':'+file],{encoding:'utf8'}), now = fs.readFileSync(file,'utf8');
function parts(s) {
  const marker = '{/* Proyecto e importación rápida */}';
  const from = s.indexOf('\n          <div className=',s.indexOf(marker));
  const to = s.indexOf('\n\n          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">',from);
  assert(from >= 0 && to > from);
  return [s.slice(0,from),s.slice(from,to).trim(),s.slice(to)];
}
const [prefix, oldBlock, suffix] = parts(old), [prefix2, block, suffix2] = parts(now);
assert.equal(prefix,prefix2); assert.equal(suffix,suffix2);
const sf = ts.createSourceFile(file,now,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
assert.equal(sf.parseDiagnostics.length,0);
const long = 'Projet_ÄußerstLangerModellname_'.repeat(12)+'final.3mf';
const jobs = Array.from({length:42},(_,i)=>({id:'job-'+i,jobName:i===0?long:i===1?'':'Model '+i,filename:'fallback-'+i+'.gcode',totalGrams:123+i}));
function build(jsx, lang, gcodeJobs) {
  const dict = JSON.parse(fs.readFileSync('src/shared/locales/'+lang+'.json','utf8'));
  const calls = [];
  const React = {createElement: (type,props,...children)=>({type,props:props||{},children:children.flat(Infinity)})};
  const t = k=>{assert(Object.hasOwn(dict,k),k);return dict[k]};
  const fmtG = n=>`${n} g`; // stub compartido: la expresión y el formateador real quedan intactos
  const jobDisplayName = j=>j.jobName;
  const applyJobToQuote = j=>calls.push(j.id), handleOpenSlicerFile = ()=>calls.push('file');
  const FileText = 'svg', Upload = 'svg';
  const compiled = ts.transpileModule('return ('+jsx+');',{compilerOptions:{jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2022}}).outputText;
  const tree = Function('React','t','fmtG','jobDisplayName','lang','gcodeJobs','applyJobToQuote','handleOpenSlicerFile','FileText','Upload',compiled)(React,t,fmtG,jobDisplayName,lang,gcodeJobs,applyJobToQuote,handleOpenSlicerFile,FileText,Upload);
  function find(x,type){if(x?.type===type)return x;for(const c of x?.children||[]){const r=find(c,type);if(r)return r;}}
  const select=find(tree,'select'),button=find(tree,'button');
  assert.equal(select.props.value,'');assert.equal(select.props['aria-label'],dict.quoteImportFromInbox);
  for(const value of ['', 'not-present','job-0','job-39'])select.props.onChange({target:{value}});
  button.props.onClick();
  assert.deepEqual(calls,gcodeJobs.length?['job-0','job-39','file']:['file']);
  function text(x){return typeof x==='object'?x.children.map(text).join(''):String(x??'')}
  const options=select.children.filter(x=>x.type==='option').map(o=>({value:o.props.value,label:text(o),title:o.props.title}));
  assert.equal(options.length,gcodeJobs.length?41:1);
  const esc = s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
  function html(x){if(x===null||x===undefined||typeof x==='boolean')return '';if(typeof x!=='object')return esc(x);const attrs=Object.entries(x.props).filter(([k,v])=>!['key','size'].includes(k)&&typeof v!=='function').map(([k,v])=>' '+(k==='className'?'class':k)+'="'+esc(v)+'"').join('');return '<'+x.type+attrs+'>'+ (x.type==='style'?x.children.join(''):x.children.map(html).join(''))+'</'+x.type+'>';}
  return {html:html(tree),options,aria:select.props['aria-label']};
}
(async()=>{
const cases={};
for(const lang of ['es','en','it','pt','de','fr'])for(const [state,fixture] of [['empty',[]],['jobs',jobs]]){
  const a=build(oldBlock,lang,fixture),b=build(block,lang,fixture);
  assert.deepEqual(a.options.map(({value,label})=>({value,label})),b.options.map(({value,label})=>({value,label})));
  assert.equal(a.aria,b.aria);for(const opt of b.options.slice(1))assert.equal(opt.title,opt.label);
  cases[lang+'-'+state]=b;
}
// Jerarquía real de ToolsView y QuoteCalculatorTool; el resto de la pantalla no se monta.
const tools=fs.readFileSync('src/components/tools/ToolsView.tsx','utf8');
const outer='flex-1 overflow-y-auto p-4 sm:p-6 workbench-bg',inner='max-w-6xl mx-auto space-y-5',grid='grid grid-cols-1 lg:grid-cols-12 gap-5 items-start',left='lg:col-span-7 space-y-5',card='p-5 rounded-2xl bg-surface-1 border border-line shadow-xs space-y-4';
for(const c of [outer,inner])assert(tools.includes('className="'+c+'"'));
for(const c of [grid,left,card])assert(now.includes('className="'+c+'"'));
const wrap = h=>`<div class="${outer}"><div class="${inner}"><div class="${grid}"><div class="${left}"><div class="${card}">${h}</div></div></div></div></div>`;
for(const c of Object.values(cases))c.html=wrap(c.html);
const classes=new Set();for(const c of Object.values(cases))for(const m of c.html.matchAll(/class="([^"]+)"/g))for(const name of m[1].split(' '))classes.add(name);
const twRoot=path.dirname(require.resolve('tailwindcss/package.json'));
const css=await tw.compile(fs.readFileSync('src/index.css','utf8'),{base:process.cwd(),loadStylesheet:async(id,base)=>{let p=id==='tailwindcss'?path.join(twRoot,'index.css'):path.resolve(base,id);return {path:p,base:path.dirname(p),content:fs.readFileSync(p,'utf8')}}});
console.log(JSON.stringify({cases,css:css.build([...classes]),typescript:ts.version,tailwind:require('tailwindcss/package.json').version}));
})().catch(e=>{console.error(e);process.exit(1)});
'''


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--baseline-ref', default='HEAD')
    parser.add_argument('--chromium', default=os.environ.get('CHROMIUM', '/usr/bin/chromium'))
    parser.add_argument('--output', type=Path)
    parser.add_argument('--widths', type=int, nargs='+', default=[960, 1023, 1024, 1100, 1280, 1366, 1920, 2560])
    args = parser.parse_args()
    env = os.environ.copy()
    # Usa paquetes instalados localmente o globales; no instala nada.
    if not env.get('NODE_PATH'):
        env['NODE_PATH'] = subprocess.check_output(['npm', 'root', '-g'], text=True).strip()
    data = json.loads(subprocess.check_output(['node', '-e', JS, args.baseline_ref], cwd=ROOT, env=env, text=True))
    widths = args.widths
    results = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, headless=True, args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 960, 'height': 620})
        for width in widths:
            page.set_viewport_size({'width':width,'height':620 if width<=1100 else 900})
            for key, case in data['cases'].items():
                for fallback in (False, True):
                    page.set_content('<style>'+data['css']+'</style>'+case['html'], wait_until='domcontentloaded')
                    sel=page.locator('select')
                    if fallback:
                        # Reproduce la ruta de navegador sin appearance:base-select.
                        page.locator('select').evaluate('(s)=>s.parentElement.querySelector("style").remove()')
                    measured=sel.evaluate('''s=>{const r=s.getBoundingClientRect(),c=getComputedStyle(s),p=s.parentElement.getBoundingClientRect(),canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');ctx.font=`${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;const arrow=c.appearance==='base-select'?24:0;return {width:r.width,available:r.width-parseFloat(c.paddingLeft)-parseFloat(c.paddingRight)-parseFloat(c.borderLeftWidth)-parseFloat(c.borderRightWidth)-arrow,text:ctx.measureText(s.options[0].textContent).width,inside:r.left>=p.left-1&&r.right<=p.right+1&&r.right<=innerWidth,appearance:c.appearance,aria:s.getAttribute('aria-label'),scroll:s.parentElement.scrollWidth,client:s.parentElement.clientWidth}}''')
                    assert measured['inside'] and measured['scroll']<=measured['client']+1,(key,width,fallback,measured)
                    assert measured['available']>=measured['text']+4,(key,width,fallback,measured)
                    assert measured['aria']==case['aria']
                    assert sel.locator('option').count()==len(case['options'])
                    results.append({'scenario':'closed','key':key,'viewportWidth':width,'fallback':fallback,**measured})
                    if not fallback and key.endswith('-jobs'):
                        assert measured['appearance']=='base-select',(key,width,measured)
                        sel.click()
                        assert sel.evaluate('s=>s.matches(":open")')
                        opt=sel.locator('option').nth(1)
                        m=opt.evaluate('''o=>{const r=o.getBoundingClientRect(),c=getComputedStyle(o),s=o.parentElement,pr=s.getBoundingClientRect();return {width:r.width,height:r.height,scroll:o.scrollWidth,client:o.clientWidth,left:r.left,right:r.right,anchorWidth:pr.width,whiteSpace:c.whiteSpace,wrap:c.overflowWrap,text:o.textContent,title:o.title}}''')
                        assert m['height']>40 and m['whiteSpace']=='normal' and m['wrap']=='anywhere',(key,width,m)
                        assert m['scroll']<=m['client']+1 and m['right']<=width+1 and m['left']>=-1 and m['width']<=m['anchorWidth']+1,(key,width,m)
                        assert m['text']==case['options'][1]['label']==m['title']
                        # Interacción real DOM: seleccionar por ratón y por teclado.
                        opt.click()
                        assert sel.input_value()=='job-0'
                        sel.select_option('')
                        sel.focus();page.keyboard.press('Space');page.keyboard.press('ArrowDown');page.keyboard.press('Enter')
                        assert sel.input_value()=='job-0',(key,width,sel.input_value())
                        results.append({'scenario':'open-long-and-select','key':key,'viewportWidth':width,**m})
        result={'chromium':browser.version,'typescript':data['typescript'],'tailwind':data['tailwind'],'widths':widths,'closed':sum(x['scenario']=='closed' for x in results),'open':sum(x['scenario']=='open-long-and-select' for x in results),'results':results,'scope':'DOM real; JSX aislado, fuentes fallback; callbacks probados en doble JS, no React/Electron'}
        browser.close()
    if args.output:args.output.write_text(json.dumps(result,ensure_ascii=False,indent=2))
    print(json.dumps({k:v for k,v in result.items() if k!='results'},ensure_ascii=False))

if __name__=='__main__':main()
