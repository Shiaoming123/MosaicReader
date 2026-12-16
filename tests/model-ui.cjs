// Exercises the real Python launcher and browser. The only model is this local HTTP stub.
const {chromium}=require('playwright');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {render}=require('./multiscript.cjs');
const fixture={text:'May 24 at noon',font:'Arial',size:18,k:3,x:0,y:2};
const value=async page=>(await page.textContent('#result')).replaceAll('\u00a0',' ');
const waitForMatch=page=>page.waitForFunction(()=>document.querySelector('#result button')||
  !document.querySelector('#problem').hidden);

async function test(){
  const calls=[],posts=[],errors=[];
  let mode=1,child,browser,finish;
  const stub=http.createServer(async(req,res)=>{
    let body='';req.setEncoding('utf8');
    for await(const text of req)body+=text;
    calls.push({path:req.url,body:JSON.parse(body)});
    const reply=()=>res.end(JSON.stringify({done:true,message:{content:JSON.stringify({index:mode})}}));
    if(mode==='hold')finish=()=>{mode=1;reply();};else reply();
  });
  stub.listen(0,'127.0.0.1');
  await once(stub,'listening');
  try{
    const source='from tools.local_model import make_server\n'+
      's=make_server("demo:local",0,'+stub.address().port+')\n'+
      'print(s.server_port,flush=True)\ns.serve_forever()';
    child=spawn(process.env.PYTHON||'python',['-B','-c',source],
      {cwd:path.resolve(__dirname,'..'),windowsHide:true,stdio:['ignore','pipe','inherit']});
    const [chunk]=await Promise.race([once(child.stdout,'data'),once(child,'exit').then(()=>{throw Error('Python failed to start');})]);
    const port=Number(chunk.toString().trim());
    assert(port>0);
    const origin='http://127.0.0.1:'+port;
    browser=await chromium.launch();
    const ctx=await browser.newContext({locale:'zh-CN',viewport:{width:1280,height:850}});
    const painter=await ctx.newPage(),page=await ctx.newPage();
    const image=await render(painter,fixture);
    ctx.on('request',r=>{
      if(!r.url().startsWith('http'))return;
      if(new URL(r.url()).origin!==origin)errors.push(r.url());
      if(r.method()==='POST')posts.push({path:new URL(r.url()).pathname,data:r.postDataJSON()});
      else if(r.method()!=='GET')errors.push(r.method());
    });
    page.on('pageerror',e=>errors.push(e.message));
    await page.goto(origin+'/',{waitUntil:'networkidle'});
    await page.selectOption('#firstScript','proportional');
    await page.setInputFiles('#file',image);
    await waitForMatch(page);
    assert.equal(await value(page),fixture.text);
    await page.click('#meta > summary');
    await page.click('#termsPanel > summary');
    await page.fill('#terms','PRIVATE_TERM\nnoorr');
    assert.equal(await page.locator('.reading small').first().textContent(),'词表命中');
    const alt=await page.locator('.readingText').first().textContent();
    assert.equal(alt,'May 24 at noorr');
    assert.equal(await value(page),fixture.text);
    await page.locator('.reading').first().click();
    assert.equal(await value(page),alt);
    assert.equal(await page.locator('#result .selected').count(),1);
    assert(await page.isHidden('#review'));
    await page.locator('#result button').last().click();
    await page.fill('#edit','X');await page.press('#edit','Enter');
    assert.equal(await value(page),alt.slice(0,-1)+'X');
    await page.click('#undo');assert.equal(await value(page),alt);
    await page.click('#undo');assert.equal(await value(page),fixture.text);
    await page.click('.modelOpen');
    assert((await page.textContent('#modelAddress')).includes('127.0.0.1:'+stub.address().port+'/api/chat'));
    const choices=await page.locator('#modelChoices li').allTextContents();
    assert.deepEqual(choices,[fixture.text,alt]);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#modelChoices li').count(),0);
    assert.deepEqual(posts,[]);assert.deepEqual(calls,[]);
    for(const lang of ['en','zh-TW','ja','ko','zh-CN']){
      await page.selectOption('#locale',lang);await page.click('.modelOpen');
      assert((await page.textContent('#modelHeading')).length>0);
      for(const w of [320,390,768,1280]){
        await page.setViewportSize({width:w,height:820});
        assert(await page.evaluate(()=>{
          const d=document.querySelector('dialog');
          return d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth;
        }),lang+' overflow at '+w);
      }
      await page.click('#modelDismiss');
    }
    assert.deepEqual(posts,[]);
    await page.click('.modelOpen');await page.click('#modelSend');
    await page.locator('#modelUse').waitFor({state:'visible'});
    assert.equal(await value(page),fixture.text);
    assert.deepEqual(posts,[{path:'/__mr/rank',data:{choices}}]);
    assert.equal(calls.length,1);assert.equal(calls[0].path,'/api/chat');
    assert.deepEqual(JSON.parse(calls[0].body.messages.at(-1).content),choices);
    assert(!JSON.stringify(calls).includes('PRIVATE_TERM'));
    assert(!JSON.stringify(calls).includes('input.png'));
    assert.equal(await page.textContent('.recommended'),alt);
    if(process.env.MR_CAPTURE)await page.screenshot({path:path.join(process.env.MR_CAPTURE,'model-preview.png')});
    await page.click('#modelUse');
    assert.equal(await value(page),alt);
    await page.click('#undo');assert.equal(await value(page),fixture.text);
    mode=98;
    await page.click('.modelOpen');await page.click('#modelSend');
    await page.locator('#modelSend').waitFor({state:'hidden'});
    assert.match(await page.textContent('#modelState'),/保留/);
    assert(await page.isHidden('#modelUse'));await page.click('#modelDismiss');
    mode='hold';
    await page.click('.modelOpen');await page.click('#modelSend');
    for(let i=0;i<200&&!finish;i++)await new Promise(resolve=>setTimeout(resolve,10));
    assert(finish);await page.click('#modelDismiss');
    await page.locator('#result button').first().click();
    await page.fill('#edit','Z');await page.press('#edit','Enter');
    finish();await page.waitForFunction(()=>document.querySelector('#review').hidden);
    assert.equal(await value(page),'Z'+fixture.text.slice(1));assert(await page.isHidden('dialog'));
    await page.click('#undo');await page.click('#back');
    assert.equal(await page.inputValue('#terms'),'');
    assert.equal(await page.locator('#modelChoices li').count(),0);
    assert.equal(posts.length,3);assert.equal(calls.length,3);assert.deepEqual(errors,[]);
    console.log('Verified preview, send, reject, cancel, per-character and line undo, glossary privacy, 5 locales × 4 widths.');
  }finally{
    if(browser)await browser.close();
    if(child&&child.exitCode===null){child.kill();await once(child,'exit');}
    stub.close();
  }
}
test().catch(e=>{console.error(e);process.exitCode=1;});
