// Offline UI guardrails. Pass URL and the directory created by tests/run.sh.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {chromium}=require('playwright');
const {render,screenshot,watchWorker}=require('./multiscript.cjs');
const [url,fixtures]=process.argv.slice(2);
assert(url&&fixtures);
const modes=['zh','tw','ja','ko','latin','proportional','cyrillic','greek'];
const negative=['blank.png','covered.png','lossy.jpg','random.png'];
async function main(){
  const browser=await chromium.launch();
  try{
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1280,height:800}});
    const page=await ctx.newPage(),painter=await ctx.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await watchWorker(page);
    await page.goto(url,{waitUntil:'networkidle'});
    await ctx.setOffline(true);
    ctx.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url());});
    const read=async(image,mode)=>{
      if(await page.isVisible('#intro'))await page.selectOption('#firstScript',mode);
      else await page.selectOption('#script',mode);
      await page.evaluate(()=>{window.lastMatch=null;});
      await page.setInputFiles('#file',image);
      await page.waitForFunction(()=>window.lastMatch&&document.querySelector('#busy').hidden);
      assert.equal(await page.inputValue('#script'),mode);
      const got=await page.evaluate(()=>({
        value:document.querySelector('#result').textContent.replaceAll('\u00a0',' '),
        error:document.querySelector('#problem').textContent,
        line:window.lastMatch.lines?.[0]
      }));
      assert.equal(got.value,got.line?.text||'');
      assert.notEqual(Boolean(got.error),Boolean(got.value));
      return got;
    };
    for(const lang of modes){
      for(const file of negative){
        const image={name:'negative.'+file.split('.').at(-1),mimeType:file.endsWith('.jpg')?'image/jpeg':'image/png',
          buffer:fs.readFileSync(path.join(fixtures,file))};
        assert.equal((await read(image,lang)).value,'',lang+' accepted '+file);
      }
    }
    console.log('32/32 negative inputs rejected.');
    // Reuse the same font/size across different alphabets in one worker.
    const examples=[['proportional','May 24 at noon'],['cyrillic','Іра їде до Києва'],['greek','Ιούλιος στην Αθήνα'],
      ['proportional','May 24 at noon']];
    const images=[];
    for(const [lang,text] of examples){
      const image=await render(painter,{font:'Arial',size:18,k:3,x:0,y:2,text});
      images.push(image);
      const got=await read(image,lang);
      assert.equal(got.value,text,lang);
      assert.equal(got.line.offsets.length,text.length+1);
      assert.equal(got.line.options.length,text.length);
      assert(got.line.options.every(v=>v.every(c=>[...c].length===1)));
      await page.locator('#result button').last().click();
      assert.equal(await page.textContent('#pos'),'1 / '+text.length);
      assert.equal(await page.locator('.modelOpen').count(),0);
    }
    for(const [index,lang] of [[1,'greek'],[2,'proportional'],[0,'cyrillic']]){
      const wrong=await read(images[index],lang);
      assert.equal(wrong.value,'','wrong script should reject this fixture');
    }
    // These CSS screenshots contain a pair of accents that can look identical
    // at block scale. A correct alternative is useful but is not an exact match.
    for(const text of ['Já mám dvě kočky','Jà mám dvě kočky','Ja mam dve kocky',
      'JÁ MÁM DVĚ KOČKY','Café après le dîner','Cafè après le dîner','Nuit à Paris','Mañana a las 8']){
      const spec={text,font:'Arial',size:20,k:4,x:2,y:1};
      const input=await render(painter,spec,await screenshot(painter,spec));
      const {value,line}=await read(input,'proportional');
      assert(line&&line.error<=1.2,text);
      if(value!==text){
        assert.equal(text,'Já mám dvě kočky');
        assert.equal(value,'Jà mám dvě kočky');
        assert(line.alternatives.some(v=>v.text===text&&v.error<=1.2));
        await page.click('#meta > summary');
        await page.locator('.reading').filter({hasText:text}).click();
        assert.equal((await page.textContent('#result')).replaceAll('\u00a0',' '),text);
        await page.click('#undo');
        assert.equal((await page.textContent('#result')).replaceAll('\u00a0',' '),value);
      }
    }
    await page.selectOption('#script','proportional');
    const long=await render(painter,{font:'Arial',size:18,k:4,x:1,y:2,text:'Changing the phrase '.repeat(4)+'now'});
    await page.setInputFiles('#file',long);
    await page.locator('#busy').waitFor({state:'visible'});
    await page.click('#cancel');
    assert(await page.isVisible('#problem'));
    assert.equal((await read(images[0],'proportional')).value,examples[0][1]);
    assert.deepEqual(errors,[]);
    console.log('Script switches, wrong-script rejection, cancellation and retry passed with zero HTTP requests.');
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1});
