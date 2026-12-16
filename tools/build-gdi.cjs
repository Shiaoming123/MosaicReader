// node tools/build-gdi.cjs <GdiMetrics.exe> <output.bin> on Windows with Playwright.
// GDI and Canvas probes stay in memory. No screenshot, phrase list or font file is read.
const {chromium}=require('playwright');
const {execFileSync}=require('node:child_process');
const {deflateSync}=require('node:zlib');
const {writeFileSync}=require('node:fs');
const assert=require('node:assert/strict');
const {alphabets,gdiClusters}=require('../docs/alphabets.js');
const families=['Arial','Segoe UI','Calibri'];
const letters=[...new Set(Object.values(alphabets).flat().join('')),...gdiClusters];
const zones=[[.555,.36,.165],[.545,.28],[.36]];
const tile=40,area=tile*tile;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sum=a=>a.reduce((x,y)=>x+y,0);

async function reference(page,font,size){
  const {widths,data}=await page.evaluate(({font,size,letters,tile})=>{
    const canvas=new OffscreenCanvas(tile*letters.length,tile);
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
    ctx.font=size+'px "'+font+'"';
    ctx.fillStyle='#f5f5f5';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle='#202020';
    const widths=letters.map((c,i)=>{
      ctx.fillText(c,i*tile+4,size+4);
      return ctx.measureText(c).width;
    });
    const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let bytes='';
    for(let i=0;i<letters.length;i++)for(let y=0;y<tile;y++)for(let x=0;x<tile;x++)
      bytes+=String.fromCharCode(245-rgba[(y*canvas.width+i*tile+x)*4+1]);
    return {widths,data:btoa(bytes)};
  },{font,size,letters,tile});
  return {widths,ink:Buffer.from(data,'base64')};
}

// Align the Canvas baseline once per size, independently of any input line.
function baseline(gdi,ink){
  let best=Infinity,dy=0;
  for(let shift=-6;shift<=8;shift++){
    let loss=0;
    for(let i=0;i<letters.length;i++)for(let y=0;y<tile;y++){
      const b=i*area+(y-shift+tile)%tile*tile;
      for(let x=0;x<tile;x++)loss+=(gdi[i][y*tile+x]-ink[b+x])**2;
    }
    if(loss<best){best=loss;dy=shift;}
  }
  return dy;
}

// Match cumulative ink on one axis. Each coefficient moves an integration
// boundary on the device's own glyph, in units of 1/12 pixel.
function shifts(a,b){
  const ratio=sum(a)/Math.max(.001,sum(b));
  let actual=0,target=0;
  return a.map((v,i)=>{
    actual+=v;target+=b[i]*ratio;
    let delta=0,remaining=Math.abs(target-actual);
    const sign=target>actual?1:-1;
    for(let j=0;j<3&&remaining>.012;j++){
      const mass=a[(i+(sign>0?j+1:-j)+tile)%tile];
      delta+=Math.min(1,remaining/Math.max(1e-5,mass));
      remaining-=mass;
    }
    return clamp(Math.round(sign*delta*12),-31,31);
  });
}

function project(source,target,start,stop,cuts,width){
  const rows=img=>Array.from({length:tile},(_,y)=>y>=stop?0:sum(img.subarray(y*tile,y*tile+tile)));
  const dy=shifts(rows(source),rows(target)),values=dy.slice(start,stop);
  let from=0;
  for(const to of [...cuts,stop]){
    const a=Array(tile).fill(0),b=Array(tile).fill(0);
    for(let x=0;x<tile;x++){
      const integral=[0];
      for(let y=0;y<stop;y++)integral.push(integral[y]+source[y*tile+x]);
      let prev=0;
      for(let y=0;y<to;y++){
        const p=clamp(y+1+dy[y]/12,0,stop),i=Math.floor(p);
        const end=Math.max(prev,integral[i]+(i<stop?(p-i)*source[i*tile+x]:0));
        if(y>=from){a[x]+=end-prev;b[x]+=target[y*tile+x];}
        prev=end;
      }
    }
    values.push(...shifts(a,b).slice(2,2+width));
    from=to;
  }
  return values;
}

function lastDifference(a,b){
  for(let i=area-1;i>=0;i--)if(a[i]!==b[i])return Math.floor(i/tile)+1;
  return 0;
}

async function build(probe,output){
  assert(probe&&output,'Pass the compiled probe and the destination for gdi.bin');
  const raw=execFileSync(probe,families,{input:letters.join('\n'),maxBuffer:16<<20});
  const bytes=[...Buffer.from('MRG2')],word=v=>bytes.push(v&255,v>>8);
  word(letters.length);
  for(const glyph of letters){
    bytes.push(glyph.length);
    for(const c of glyph)word(c.charCodeAt(0));
  }
  let pos=0;
  const browser=await chromium.launch();
  try{
    console.log('Chromium',browser.version());
    const page=await browser.newPage();
    for(const [index,font] of families.entries())for(let size=18;size<=24;size++){
      const advances=[],gdi=letters.map(()=>{
        advances.push(raw[pos++]);pos+=area;
        return raw.subarray(pos-area,pos);
      });
      const {widths,ink}=await reference(page,font,size);
      const start=4+baseline(gdi,ink),h=size+8;
      assert(start>=0&&start+h<=tile);
      const cuts=zones[index].map(r=>Math.round(size*(1-r)));
      bytes.push(cuts.length,...cuts);
      const source=letters.map((_,i)=>Float64Array.from(gdi[i],(_,p)=>
        ink[i*area+(p-(start-4)*tile+area)%area]/213));
      const target=gdi.map(a=>Float64Array.from(a,v=>v/213));
      for(const [i,c] of letters.entries()){
        if(c.length>1&&font!=='Calibri')continue;
        const a=source[i],b=target[i],advance=advances[i];
        const base=c.length===1?letters.indexOf(c.normalize('NFD')[0]):-1;
        let gain=clamp(Math.round(64*(sum(b)/Math.max(.001,sum(a))-1)),-31,31),cut=0;
        // Share an identical lower body, fitting only the upper mark separately.
        if(base>=0&&i!==base&&advance===advances[base]&&widths[i]===widths[base]){
          const s=lastDifference(a,source[base]),t=lastDifference(b,target[base]),end=Math.max(s,t);
          const canvas=sum(a.subarray(0,end*tile)),native=sum(b.subarray(0,end*tile));
          const correction=Math.round(64*(native/canvas-1));
          if(t&&s&&t<=start+size*.55&&end>start&&end<=start+size*.58&&
             canvas>=.2&&native>=.2&&Math.abs(correction)<=105){
            cut=end-start;gain=correction;
          }
        }
        assert(advance>0&&advance<=32);
        bytes.push(advance,gain,cut);
        let mass=0;
        for(let y=start;y<start+(cut||h);y++)
          mass+=sum(b.subarray(y*tile+2,y*tile+2+advance+5));
        const weight=Math.round(mass*64);
        assert(weight<=65535&&(weight>0||c===' '));
        word(weight);
        if(cut)word(base);
        bytes.push(...project(a,b,start,start+(cut||h),cut?[]:cuts.map(v=>v+start),advance+5));
      }
      const count=raw.readUInt16LE(pos);pos+=2;
      assert(count<=4096);
      word(count);
      for(let i=0;i<count;i++){
        assert(Math.abs(raw.readInt8(pos+4))<=8);
        for(let j=0;j<5;j++)bytes.push(raw[pos++]);
      }
    }
    assert.equal(pos,raw.length);
    const compressed=deflateSync(Buffer.from(bytes),{level:9});
    console.log(letters.length,'glyph units,',bytes.length,'bytes before compression,',compressed.length,'bytes stored');
    writeFileSync(output,compressed);
  }finally{await browser.close();}
}
build(...process.argv.slice(2)).catch(error=>{console.error(error.message);process.exitCode=1;});
