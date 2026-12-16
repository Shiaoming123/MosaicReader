// Matched-renderer solver regression, not an independent accuracy benchmark.
// Uses the existing local Playwright/Chromium installation, loopback HTTP only.
// PINNED=1 restricts font/size. REPORT_ONLY=1 records all outputs for scoring.
// This solver test bypasses image intake and grid detection.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'../docs');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
 if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/plain');res.end(fs.readFileSync(file));}
 catch{res.writeHead(404);res.end();}
});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const br=await chromium.launch({headless:true});try{
 const p=await br.newPage();await p.route('**/*',route=>{assert(new URL(route.request().url()).hostname==='127.0.0.1');route.continue();});p.on('console',m=>console.error(m.text()));await p.goto('http://127.0.0.1:'+server.address().port+'/proportional.js');
 const samples=[
 ['Hello world 123',20,3,'Arial'],
 ['Meet me at 20:45',22,4,'Segoe UI'],
 ['Order 4096 ready',24,5,'Arial'],
 ['Room 27 on floor 3',18,3,'Arial'],
 ['Bring 8 maps on Friday',24,4,'Calibri'],
 ['My code is Z7x-924',21,3,'Segoe UI'],
 ['AVATAR To WA 64',22,4,'Arial'],
 ['Café déjà vu 27',23,3,'Arial'],
 ['Schöne Grüße 42',24,4,'Segoe UI'],
 ['¡Mañana a las 10!',22,3,'Arial'],
 ['Do not open gate 7',19,3,'Arial'],
 ['We have 1024 files',20,5,'Calibri'],
 ['I am on my way',22,4,'Arial'],
 ['it is 10:00',20,5,'Arial'],
 ['Dziękuję za kawę',22,4,'Segoe UI'],
 ['"Ready?" she asked',23,3,'Arial'],
 ['Lunch at 1 pm',20,4,'Calibri'],
 ['Very coarse 42',22,7,'Arial']
 ];
 for(const [text,size,k,font] of samples){
 const r=await p.evaluate(async ({text,size,k,font,pinned})=>{
 const {solveProportional}=await import('./proportional.js');
 const ctx=new OffscreenCanvas(k*170,k*18).getContext('2d',{willReadFrequently:true});
 ctx.fillStyle='#f5f5f5';ctx.fillRect(0,0,k*170,k*18);ctx.fillStyle='#202020';ctx.font=size+'px '+(font==='monospace'?font:'"'+font+'"');ctx.fillText(text,k*4+2,k*4+size+1);
 const im=ctx.getImageData(0,0,k*170,k*18).data,arr=[];
 let L=170,R=-1,T=18,B=-1,max=0;
 for(let y=0;y<18;y++)for(let x=0;x<170;x++){
 let sum=0;for(let j=0;j<k;j++)for(let i=0;i<k;i++)sum+=im[((y*k+j)*k*170+x*k+i)*4+1];
 const v=245-Math.round(sum/k/k);arr.push(v);if(v>2){L=Math.min(L,x);R=Math.max(R,x);T=Math.min(T,y);B=Math.max(B,y);max=Math.max(max,v);}
 }
 const values=[];for(let y=T;y<=B;y++)for(let x=L;x<=R;x++)values.push(arr[y*170+x]);
 const b={x:L*k,y:T*k,k,w:R-L+1,h:B-T+1,values:new Float32Array(values),valid:values.length,max};
 const t=performance.now(),res=await solveProportional(b,{lang:'proportional',font:pinned?font:'auto',size:pinned?size:0,prior:false});
 return {text,res,ms:Math.round(performance.now()-t),geometry:[b.w,b.h]};
 },{text,size,k,font,pinned:process.env.PINNED==='1'});
 const rejected=k>5;
 const expected=rejected?null:text;
 console.error('case',font,size,k,r.res?.text,r.ms); if(process.env.REPORT_ONLY!=='1')assert.strictEqual(r.res?.text??null,expected,JSON.stringify({font,size,k,...r}));
 if(r.res){
 assert.equal(r.res.options.length,r.res.text.length);
 assert.equal(r.res.offsets.length,r.res.text.length+1);
 assert.equal(r.res.offsets[0],0);
 assert(r.res.offsets.every((v,i,a)=>Number.isFinite(v)&&(!i||v>a[i-1])));
 assert(r.res.options.every((o,i)=>o.includes(r.res.text[i])));
 assert(r.res.error<=1.2);
 }
 console.log(JSON.stringify({size,k,font,...r}));

 }
 const negative=await p.evaluate(async()=>{
 const {solveProportional}=await import('./proportional.js');const {track}=await import('./platform.js');
 const b={x:0,y:0,k:4,w:24,h:5,values:new Float32Array(120),valid:120,max:100};
 let seed=37;for(let i=0;i<120;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;b.values[i]=seed%101;}
 const random=await solveProportional(b,{lang:'proportional',font:'Arial',size:20});
 const blank=await solveProportional({...b,max:0,values:new Float32Array(120)},{lang:'proportional',font:'Arial',size:20});
 track(()=>false);let cancelled=false;try{await solveProportional(b,{lang:'proportional',font:'Arial',size:20});}catch(e){cancelled=e.message==='cancel';}finally{track(()=>true);}
 return {random,blank,cancelled};
 });assert.equal(negative.random,null);assert.equal(negative.blank,null);assert(negative.cancelled);console.log(JSON.stringify({negative}));
 }finally{await br.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
