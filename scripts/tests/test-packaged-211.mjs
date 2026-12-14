import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { _electron as electron } from 'playwright-core';

const profile = mkdtempSync(join(tmpdir(), 'filoteca-ui-'));
const executablePath = resolve(process.argv[2] || 'release/win-unpacked/Filoteca.exe');
const env = { ...process.env, FILOTECA_USERDATA: profile, LOCALAPPDATA:profile, APPDATA:profile, FILOTECA_CHANNEL:'stable' };
delete env.VITE_DEV_SERVER_URL;
const run = async (restart) => {
  const app = await electron.launch({executablePath,env,timeout:30000});
  try {
    const page = await app.firstWindow({timeout:20000});
    page.setDefaultTimeout(9000);
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    assert.equal(await app.evaluate(({app})=>app.getVersion()),JSON.parse(readFileSync('package.json','utf8')).version);
    await page.waitForSelector('[data-testid="tab-settings"]');
    const db = await page.evaluate(()=>window.filoteca.db.path());
    assert.equal(db,join(profile,'filoteca.db'));
    assert.equal(await page.evaluate(()=>!!(window.filoteca.slicing || window.filoteca.opportunities)),false);
    if (restart) {
      assert.equal(await page.evaluate(async()=> (await window.filoteca.db.load()).data.settings.language),'fr');
      console.log('PASS · French preference persisted after restart');
      return;
    }
    await page.getByText('Omitir',{exact:true}).click();
    await page.getByTestId('tab-settings').click();
    await page.getByTestId('settings-version-footer').waitFor();
    const data = await page.evaluate(async()=> (await window.filoteca.db.load()).data);
    assert.ok(data.rolls.length>=15 && data.rolls.every(r=>r.seed));
    for (const lang of ['es','en','pt','it','de','fr']) {
      await page.getByTestId('settings-language-'+lang).click();
      const dict = JSON.parse(readFileSync('./src/shared/locales/'+lang+'.json'));
      await page.getByText(dict.contributorThanks,{exact:true}).waitFor();
      for(const width of [960,1400]){
        await app.evaluate(({BrowserWindow},w)=> BrowserWindow.getAllWindows()[0].setSize(w,760),width);
        await page.waitForTimeout(180);
        const layout = await page.evaluate(()=>{
          const buttons = [...document.querySelectorAll('header button[data-testid]')].map(e=>e.getBoundingClientRect());
          return buttons.length>=7 && buttons.every(b=> b.x>=0 && b.right<=innerWidth && b.width>0 && b.bottom<=50);
        });
        assert.ok(layout,lang+' '+width);
      }
      console.log('PASS · '+lang+' · settings, credits, toolbar 960 / 1400');
    }
    const translations = JSON.parse(readFileSync('./src/shared/locales/fr.json'));
    await page.getByText(translations.settingsSeedClearBtn,{exact:true}).click();
    await page.waitForFunction(async()=> (await window.filoteca.db.load()).data.rolls.length===0);
    await page.getByText(translations.settingsSeedReloadBtn,{exact:true}).click();
    await page.waitForFunction(async()=> (await window.filoteca.db.load()).data.rolls.length>=15);
    assert.deepEqual(errors,[]);
    console.log('PASS · isolated SQLite, clear/reload, experimental features off');
  } finally { await app.close(); }
};
await run(false);
await run(true);
