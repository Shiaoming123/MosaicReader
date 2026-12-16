// Samples use the same worker as a file import. The non-SC fonts here are Windows fonts.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const url=process.argv[2]||'http://127.0.0.1:8000/';
const messages={zh:'马赛克真的能遮住文字吗',tw:'這裡的風景真漂亮',ja:'明日は何時に会いますか',
  ko:'내일 오후에 만나요',latin:'See you at 10:30',proportional:'Coffee at the café?',
  cyrillic:'Встреча в пять часов',greek:'Καλημέρα κόσμε!'};
(async()=>{
  const browser=await chromium.launch();
  try{
    const context=await browser.newContext({locale:'en',viewport:{width:1366,height:860}});
    const page=await context.newPage(),errors=[],failed=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(url,{waitUntil:'networkidle'});
    await context.setOffline(true);
    context.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url());});
    for(const [lang,expected] of Object.entries(messages)){
      await page.selectOption('#firstScript',lang);
      for(const k of lang==='zh'?[6,4,8]:[4,3,5]){
        await page.click('[data-k="'+k+'"]');
        assert.equal(await page.getAttribute('[data-k="'+k+'"]','aria-pressed'),'true');
        await page.locator('.demo').first().click();
        await page.waitForFunction(()=>!document.querySelector('#desk').hidden&&document.querySelector('#busy').hidden);
        assert.equal(await page.inputValue('#script'),lang);
        assert.equal(await page.isChecked('#prior'),lang==='zh');
        const value=(await page.textContent('#result')).replaceAll('\u00a0',' ');
        const info=await page.textContent(value?'#rows':'#problem');
        console.log([lang,k,value,info].join('\t'));
        if(value!==expected||!info.includes(k+' × '+k+' px'))failed.push({lang,k,value,info});
        if(k===4&&value===expected){
          for(const width of [320,390,1366]){
            await page.setViewportSize({width,height:860});
            const bounds=await page.locator('#result button').first().boundingBox();
            const target=width<760?44:32;
            assert(bounds.width>=target&&bounds.height>=target,lang+' narrow character button at '+width);
            await page.fill('#edit','甲乙');
            if(width===390)await page.click('#change button');
            else await page.press('#edit','Enter');
            assert(await page.isVisible('#editError'));
            assert.equal(await page.getAttribute('#edit','aria-invalid'),'true');
            assert.equal((await page.textContent('#result')).replaceAll('\u00a0',' '),expected);
            assert(await page.isDisabled('#undo'));
            const replacement=width===320?'𠮷':width===390?'e\u0301':' ';
            await page.fill('#edit',replacement);
            assert(await page.isHidden('#editError'));
            await page.press('#edit','Enter');
            assert.equal((await page.textContent('#result')).replaceAll('\u00a0',' '),replacement.normalize('NFC')+expected.slice(1));
            await page.click('#undo');
            assert.equal((await page.textContent('#result')).replaceAll('\u00a0',' '),expected);
          }
        }
        await page.click('#back');
      }
    }
    assert.deepEqual(errors,[]);
    assert.deepEqual(failed,[]);
    console.error('24 demo readings, no additional HTTP requests.');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
