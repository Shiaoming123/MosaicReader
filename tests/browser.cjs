// Usage: node tests/browser.cjs http://127.0.0.1:8000/ [generated/manifest.tsv ...]
// Only pass public, synthetic fixtures. No server-side recognition endpoint is used.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8000/';
const manifests=process.argv.slice(3);
const demo='马赛克真的能遮住文字吗';
async function read(page){
  // Poll on animation frames. Locator backoff can otherwise add up to 500ms
  // to import-to-result timings for fast fixtures.
  await page.waitForFunction(()=>!document.getElementById('desk').hidden &&
    (!document.getElementById('problem').hidden||document.querySelector('#result button')));
  return page.evaluate(()=>Array.from(document.querySelectorAll('#result>div'),
    el=>el.textContent.replaceAll('\u00a0',' ')).join(''));
}
async function run(){
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1366,height:860}});
    const page=await context.newPage();
    const errors=[],late=[],requests=[];
    let offline=false;
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    context.on('request',r=>{
      if(!r.url().startsWith('http'))return;
      requests.push([r.method(),r.url()]);
      if(offline)late.push(r.url());
    });
    const response=await page.goto(url,{waitUntil:'networkidle'});
    assert(response.ok());
    await page.evaluate(()=>document.fonts.ready);
    assert.match(await page.title(),/MosaicReader/);
    const ids=await page.evaluate(()=>Array.from(document.querySelectorAll('[id]'),e=>e.id));
    assert.equal(ids.length,new Set(ids).size,'duplicate element IDs');
    const source=new URL(page.url()).origin;
    for(const [method,href] of requests){
      assert.equal(method,'GET');assert.equal(new URL(href).origin,source);
    }
    await context.setOffline(true);offline=true;
    if(manifests.length){
      for(const filename of manifests){
        const rows=fs.readFileSync(filename,'utf8').trimEnd().split(/\r?\n/);
        for(const row of rows){
          const [name]=row.split('\t');
          const file=path.resolve(path.dirname(filename),name);
          const start=performance.now();
          await page.setInputFiles('#file',file);
          const value=await read(page);
          const ms=Math.round(performance.now()-start);
          console.log([name,value,ms,await page.textContent(value?'#rows':'#problem')].join('\t'));
          await page.click('#back');
        }
      }
    }else{
      const cursor=selector=>page.$eval(selector,el=>getComputedStyle(el).cursor);
      const fine=await page.evaluate(()=>matchMedia('(hover:hover) and (pointer:fine) and (forced-colors:none)').matches);
      if(fine){
        const arrow=await cursor('#intro h1'),hand=await cursor('.demo');
        assert.match(arrow,/^url\("data:image\/svg\+xml,.*\) 2 2, default$/);
        assert.match(hand,/^url\("data:image\/svg\+xml,.*\) 11 2, pointer$/);
        assert.equal(await cursor('.release'),hand);
        await page.emulateMedia({forcedColors:'active'});
        assert.equal(await cursor('.demo'),'pointer');
        assert.equal(await cursor('#intro h1'),'auto');
        await page.emulateMedia({forcedColors:'none'});
      }
      assert.equal(await cursor('#slider'),'ew-resize');
      let imported;
      for(const k of [6,4,8]){
        await page.click('[data-k="'+k+'"]');
        assert.equal(await page.getAttribute('[data-k="'+k+'"]','aria-pressed'),'true');
        if(k===6)imported=await page.$eval('#mosaic',canvas=>canvas.toDataURL().split(',')[1]);
        await page.locator('.demo').first().click();
        assert.equal(await read(page),demo);
        assert((await page.textContent('#rows')).includes(k+' × '+k+' px'));
        assert(await page.isEnabled('#copy'));
        for(const code of ['zh-TW','en','ja','ko','zh-CN']){
          await page.selectOption('#locale',code);
          assert.equal(await page.getAttribute('html','lang'),code);
          assert.equal(await page.textContent('#result'),demo);
        }
        await page.locator('#result button').nth(2).click();
        assert.equal(await cursor('#edit'),'text');
        assert.equal(await cursor('#preview'),'grab');
        if(fine)assert.equal(await cursor('#result button'),await cursor('#copy'));
        const selected=page.locator('#result button.selected');
        await selected.hover();
        await page.waitForFunction(()=>{
          const selected=document.querySelector('#result button.selected');
          return selected && getComputedStyle(selected).backgroundColor===
            getComputedStyle(document.querySelector('#candidates .selected')).backgroundColor;
        },undefined,{timeout:2000});
        await page.locator('#candidates button').nth(1).click();
        assert.notEqual(await page.textContent('#result'),demo);
        await page.click('#undo');
        await page.fill('#edit','光');await page.press('#edit','Enter');
        assert.equal(await page.textContent('#result'),demo.replace('克','光'));
        await page.click('#undo');assert.equal(await page.textContent('#result'),demo);
        for(const id of ['plus','minus','zoom','crop'])await page.click('#'+id);
        assert.equal(await page.getAttribute('#crop','aria-pressed'),'true');
        assert.equal(await cursor('#preview'),'crosshair');
        await page.keyboard.press('Escape');
        assert.equal(await page.getAttribute('#crop','aria-pressed'),'false');
        await page.click('#back');
      }
      // Re-import the exported PNG without the demo's font hint.
      await page.setInputFiles('#file',{name:'roundtrip.png',mimeType:'image/png',buffer:Buffer.from(imported,'base64')});
      assert.equal(await read(page),demo);
      await page.click('#back');
      // The published report is separate from the reader. The gallery replays pixels,
      // including real mistakes and rejections, without a font hint or stored answer.
      await page.locator('[data-glyph="字"]').click();
      assert.equal(await page.textContent('#difference'),'0.00 / 255');
      await page.locator('[data-glyph="守"]').click();
      assert.notEqual(await page.textContent('#difference'),'0.00 / 255');
      const blocks=page.locator('#metrics button');
      assert.equal(await blocks.count(),48);
      const recorded=await page.evaluate(async()=>{
        const entries=[];
        for(let i=0;i<24;i++){
          const button=document.querySelector('#metrics button[data-case="'+i+'"]');
          button.click();
          const [truth,web,windows]=Array.from(document.querySelectorAll('#record dd'),n=>n.textContent);
          entries.push([truth,web,windows,button.className.split(' ')[0]]);
        }
        return entries;
      });
      assert(recorded.every(([truth,web,windows])=>truth===windows));
      assert.equal(recorded.filter(([truth,web])=>truth===web).length,19);
      assert.equal(recorded.filter(r=>r[3]==='empty').length,3);
      await page.click('#nextCase');
      assert((await page.textContent('#spec')).startsWith('01 / 24'));
      await page.click('#prevCase');
      assert((await page.textContent('#spec')).startsWith('24 / 24'));
      await blocks.nth(19).click();
      assert(await page.locator('#record mark').count()>0);
      await page.keyboard.press('ArrowLeft');
      assert((await page.textContent('#spec')).startsWith('19 / 24'));
      await blocks.nth(5).click();
      await page.click('#replay');
      const rerun=await read(page);
      assert.equal(await page.inputValue('#font'),'auto');
      assert.equal(await page.inputValue('#size'),'0');
      assert.equal(await page.inputValue('#block'),'0');
      // Another platform may have different fonts or reject this input.
      if(process.platform==='win32'&&await page.evaluate(()=>document.fonts.check('21px "Microsoft YaHei"'))){
        assert.equal(rerun,recorded[5][0]);
      }
      await page.click('#back');
      for(const width of [320,390,768,800,820,1024,1440]){
        await page.setViewportSize({width,height:850});
        for(const code of ['en','zh-TW','ja','ko','zh-CN']){
          await page.selectOption('#locale',code);
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),
            'horizontal overflow at '+width+'px / '+code);
        }
      }
      await page.setInputFiles('#file',{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('invalid')});
      await page.locator('#toast').waitFor({state:'visible'});
      assert(await page.isVisible('#intro'));
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(late,[]);
    console.error('OK',page.url(),browser.version(),requests.length,'same-origin GETs, zero additional HTTP requests during offline tests.');
  }finally{await browser.close();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
