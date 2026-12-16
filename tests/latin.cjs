// Run with Node.js and Playwright Chromium installed. Uses loopback HTTP only.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('assert');
const root=path.resolve(__dirname,'../docs');
const server=http.createServer((req,res)=>{
 const file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
 if(!file.startsWith(root+path.sep)){res.writeHead(404);return res.end();}
 try{res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':'text/plain');res.end(fs.readFileSync(file));}
 catch{res.writeHead(404);res.end();}
});
(async()=>{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const br=await chromium.launch({headless:true});try{
 const p=await br.newPage();p.on('console',m=>console.error(m.text()));await p.goto('http://127.0.0.1:'+server.address().port+'/latin.js');
 const samples=[
 ['Hello world 123',18,3,'Consolas'],
 ['Meet me at 20:45',20,4,'Courier New'],
 ['Order 4096 ready',24,5,'Consolas'],
 ['Room 27 on floor 3',22,4,'monospace'],
 ['Send 42 files today',19,3,'Courier New'],
 ['This is test 2026',21,5,'Consolas'],
 ['Gate 9 closes at 16:30',23,4,'Consolas'],
 ['Bring 8 maps on Friday',24,3,'Courier New'],
 ['My code is Z7x-924',20,5,'Consolas'],
 ['We have 1024 new files',18,4,'Courier New'],
 ['Run 3 tasks at 10 pm',22,3,'monospace'],
 ['Order ID A40 is ready',19,5,'Courier New'],
 ['Read page 28 first',24,6,'Consolas'],
 ['See you at nine',22,6,'Courier New'],
 ['Mixed widths 392',20,4,'Arial'],
 ['Very coarse 42',22,7,'Consolas']
 ];
 for(const [text,size,k,font] of samples){
 const r=await p.evaluate(async ({text,size,k,font})=>{
 const {solveLatin}=await import('./latin.js');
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
 const t=performance.now(),res=await solveLatin(b,{lang:'latin',font:'auto',size:0,prior:false});
 return {text,res,ms:Math.round(performance.now()-t),geometry:[b.w,b.h]};
 },{text,size,k,font});
 const expected=font==='Arial'||k>6?null:text;
 assert.strictEqual(r.res?.text??null,expected,JSON.stringify({font,size,k,...r}));
 assert(!r.res||r.res.options.length===text.length);
 console.log(JSON.stringify({size,k,font,...r}));

 }
 }finally{await br.close();server.close()}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
