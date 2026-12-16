// Run against a local static server. The application receives only PNG bytes and the user's script choice.
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [url='http://127.0.0.1:8000/',split='dev',modes='all',...flags]=process.argv.slice(2);
if(require.main===module)assert(['dev','test','all'].includes(split));
const corpora=['layout','alphabet','renderer','followup','joins'].filter(name=>flags.includes('--'+name));
assert(corpora.length<=1,'Choose one manifest');
const manifest=(corpora[0]||'multiscript')+'.tsv';
const source=fs.readFileSync(path.join(__dirname,manifest),'utf8');
const directory=flags.includes('--text-renderer')?flags[flags.indexOf('--text-renderer')+1]:null;
const dom=flags.includes('--dom');
if(flags.includes('--text-renderer')){
  assert(!dom,'Choose either a DOM screenshot or a TextRenderer image');
  assert(directory,'Pass the directory created by WinSamples --scripts');
  const used=fs.readFileSync(path.join(directory,manifest.replace('.tsv','.rendered.tsv')),'utf8');
  assert.equal(used.replaceAll('\r\n','\n'),source.replaceAll('\r\n','\n'),'Fixture manifest mismatch');
}
const rows=source.trim().split(/\r?\n/)
  .filter(l=>l&&!l.startsWith('#')).map((l,i)=>{
    const [part,lang,font,size,k,x,y,text]=l.split('\t');
    assert(text&&Number.isFinite(+y));
    return {id:i+1,part,lang,font,size:+size,k:+k,x:+x,y:+y,text};
  }).filter(r=>(split==='all'||r.part===split)&&(modes==='all'||modes.split(',').includes(r.lang)));
if(require.main===module)assert(rows.length>0);

// Capture a real CSS text run at device scale 1 before averaging the blocks.
async function screenshot(page,row){
  const clip=await page.evaluate(async({font,size,k,x,y,text})=>{
    const span=document.createElement('span');
    document.body.style.background='#f5f5f5';
    Object.assign(span.style,{position:'absolute',left:(4*k+x)+'px',top:(4*k+y)+'px',
      font:size+'px/1.5 "'+font+'"',whiteSpace:'pre',color:'#202020'});
    span.textContent=text;
    document.body.replaceChildren(span);
    await document.fonts.ready;
    const rect=span.getBoundingClientRect();
    return {x:0,y:0,width:(Math.ceil(rect.right/k)+6)*k,height:(Math.ceil(rect.bottom/k)+6)*k};
  },row);
  return (await page.screenshot({clip,type:'png'})).toString('base64');
}

// A whole line is rendered on a blank, separate page. No glyphs or geometry from
// the matcher are reused. The actual PNG is read through the normal file input.
async function render(page,row,sourcePNG=null){
  const base64=await page.evaluate(async({font,size,k,x,y,text,sourcePNG})=>{
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.font=size+'px "'+font+'"';
    if(sourcePNG){
      const img=new Image();img.src='data:image/png;base64,'+sourcePNG;await img.decode();
      canvas.width=img.width;canvas.height=img.height;
      ctx.drawImage(img,0,0);
    }else{
      canvas.width=(Math.ceil((ctx.measureText(text).width+x)/k)+10)*k;
      canvas.height=(Math.ceil(size*1.5/k)+10)*k;
      ctx.fillStyle='#f5f5f5';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.fillStyle='#202020';
      ctx.font=size+'px "'+font+'"';ctx.fillText(text,k*4+x,k*4+size+y);
    }
    const w=canvas.width,h=canvas.height;
    if(w%k||h%k)throw Error('Incomplete grid in source PNG');
    const data=ctx.getImageData(0,0,w,h),a=data.data;
    for(let r=0;r<h;r+=k)for(let c=0;c<w;c+=k){
      let sum=0;
      for(let j=0;j<k;j++)for(let i=0;i<k;i++)sum+=a[((r+j)*w+c+i)*4+1];
      const v=Math.round(sum/(k*k));
      for(let j=0;j<k;j++)for(let i=0;i<k;i++){
        const pos=((r+j)*w+c+i)*4;a[pos]=a[pos+1]=a[pos+2]=v;
      }
    }
    ctx.putImageData(data,0,0);
    return canvas.toDataURL('image/png').split(',')[1];
  },{...row,sourcePNG});
  return {name:'input.png',mimeType:'image/png',buffer:Buffer.from(base64,'base64')};
}
async function watchWorker(page){
  // Observe messages without modifying the image, settings or returned candidates.
  await page.addInitScript(()=>{
    const W=window.Worker;
    window.Worker=class extends W{
      constructor(...args){
        super(...args);
        this.addEventListener('message',({data})=>{
          if(data.type==='done'||data.type==='error')window.lastMatch=data;
        });
      }
    };
  });
}
async function main(){
  const browser=await chromium.launch();
  try{
    const context=await browser.newContext({locale:'zh-CN',viewport:{width:1366,height:860}});
    const painter=await context.newPage(),page=await context.newPage();
    const late=[],errors=[];let offline=false;
    context.on('request',r=>{
      if(!/^https?:/.test(r.url()))return;
      if(offline||r.method()!=='GET'||new URL(r.url()).origin!==new URL(url).origin)late.push(r.url());
    });
    page.on('pageerror',e=>errors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
    await watchWorker(page);
    const response=await page.goto(url,{waitUntil:'networkidle'});
    assert(response.ok());assert.match(await page.title(),/MosaicReader/);
    await page.evaluate(()=>document.fonts.ready);
    await context.setOffline(true);offline=true;
    const busy=()=>page.waitForFunction(()=>!document.querySelector('#desk').hidden&&
      document.querySelector('#busy').hidden&&(!document.querySelector('#problem').hidden||document.querySelector('#result button')));
    // An empty warmup opens the controls in v0.4 as well as current builds.
    const blank=await render(painter,{font:'Arial',size:20,k:4,x:0,y:0,text:''});
    await page.setInputFiles('#file',blank);
    await busy();
    assert.equal(await page.textContent('#result'),'');
    for(const row of rows){
      const image=directory?{name:'input.png',mimeType:'image/png',
        buffer:fs.readFileSync(path.join(directory,manifest.slice(0,-4)+'-'+row.id+'.png'))}:
        await render(painter,row,dom?await screenshot(painter,row):null);
      const mode=flags.includes('--v04')&&row.lang==='proportional'?'latin':row.lang;
      await page.selectOption('#script',mode);
      assert.equal(await page.inputValue('#script'),mode);
      for(const [field,value] of [['font','auto'],['size','0'],['block','0']])
        assert.equal(await page.inputValue('#'+field),value);
      await page.evaluate(()=>{window.lastMatch=null;});
      const start=performance.now();
      await page.setInputFiles('#file',image);
      await page.waitForFunction(()=>window.lastMatch!==null);
      await busy();
      const ms=Math.round(performance.now()-start);
      const observed=await page.evaluate(()=>{
        const {lines=[],code}=window.lastMatch;
        const value=Array.from(document.querySelectorAll('#result>div'),n=>n.textContent.replaceAll('\u00a0',' ')).join('\n');
        return {value,code,lines:lines.map(({text,raw,options,error,k,size,font,offsets,alternatives,opaque,renderer})=>
          ({text,raw,options,error,k,size,font,offsets,alternatives,opaque,renderer}))};
      });
      assert.equal(observed.value,observed.lines.map(l=>l.text).join('\n'));
      for(const line of observed.lines){
        assert.equal([...line.text].length,line.options.length);
        const choices=line.alternatives||[];
        assert(choices.length<=5);
        assert.equal(new Set([line.text,...choices.map(v=>v.text)]).size,choices.length+1);
        for(const v of choices){
          assert(v.text&&Number.isFinite(v.error)&&v.error>=0&&v.error<=line.error+.71);
          if(!v.offsets)assert.equal(v.text.length,line.text.length);
          else{
            assert(Number.isFinite(v.x));
            assert.equal(v.offsets.length,v.text.length+1);
            assert(v.offsets.every((x,i,a)=>Number.isFinite(x)&&(i?x>a[i-1]:x===0)));
          }
        }
        if(line.offsets){
          assert.equal(line.offsets.length,line.options.length+1);
          assert(line.offsets.every((v,i,a)=>Number.isFinite(v)&&(i?v>a[i-1]:v===0)));
        }
      }
      console.log(JSON.stringify({...row,mode,renderer:directory?'TextRenderer':dom?'DOM':'Canvas',ms,...observed}));
      assert.deepEqual(errors,[]);assert.deepEqual(late,[]);
    }
    console.error('Checked',rows.length,'PNG inputs on Chromium',browser.version(),'with no extra network requests.');
  }finally{await browser.close();}
}
module.exports={render,screenshot,watchWorker};
if(require.main===module)main().catch(err=>{console.error(err);process.exitCode=1});
