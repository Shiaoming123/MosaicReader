// Compare the Windows-generated script fixtures with the browser using PNG input only.
// Arguments after URL are pairs of directories and the NativeScripts stdout TSV for each.
const {chromium}=require('playwright');
const {render,watchWorker}=require('./multiscript.cjs');
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [url,...pairs]=process.argv.slice(2);
assert(url&&pairs.length>=2&&pairs.length%2===0);
async function main(){
  const browser=await chromium.launch();
  try{
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1366,height:860}});
    const page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await watchWorker(page);
    await page.goto(url,{waitUntil:'networkidle'});
    await context.setOffline(true);
    context.on('request',req=>{if(req.url().startsWith('http'))errors.push(req.url());});
    // Use a blank input so that the sample font and script cannot carry over.
    const painter=await context.newPage();
    const blank=await render(painter,{font:'Arial',size:20,k:4,x:0,y:0,text:''});
    await page.setInputFiles('#file',blank);
    const ready=()=>page.waitForFunction(()=>window.lastMatch&&!document.querySelector('#desk').hidden&&
      document.querySelector('#busy').hidden&&(!document.querySelector('#problem').hidden||document.querySelector('#result button')));
    await ready();
    const results={};
    for(let i=0;i<pairs.length;i+=2){
      const [dir,log]=pairs.slice(i,i+2),indices={};
      const rows=fs.readFileSync(log,'utf8').replace(/^\ufeff/,'').split(/\r?\n/).map(line=>line.split('\t'))
        .filter(row=>['tw','ja','ko','latin'].includes(row[0]));
      assert([4,8,16].includes(rows.length),'missing native fixture rows');
      for(const [lang,truth] of rows){
        const index=indices[lang]||0;
        indices[lang]=index+1;
        await page.selectOption('#script',lang);
        const file=lang+index+'.png';
        const png=fs.readFileSync(path.resolve(dir,file));
        await page.evaluate(()=>{window.lastMatch=null;});
        const start=performance.now();
        await page.setInputFiles('#file',{name:'input.png',mimeType:'image/png',buffer:png});
        await ready();
        assert.equal(await page.inputValue('#script'),lang);
        for(const [field,expected] of [['font','auto'],['block','0'],['size','0']])
          assert.equal(await page.inputValue('#'+field),expected);
        const ms=Math.round(performance.now()-start);
        const value=(await page.textContent('#result')).replaceAll('\u00a0',' ');
        assert.equal(value,await page.evaluate(()=>(window.lastMatch.lines||[]).map(l=>l.text).join('')));
        const group=results[lang]??={correct:0,wrong:0,rejected:0};
        group[!value?'rejected':value===truth?'correct':'wrong']++;
        console.log([i/2,file,truth,value,ms,await page.textContent(value?'#rows':'#problem')].join('\t'));
      }
    }
    console.error(results);
    assert.deepEqual(errors,[]);
  }finally{await browser.close();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
