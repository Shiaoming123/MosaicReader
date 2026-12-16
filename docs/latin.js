import {surface,due,checkpoint} from './platform.js';
import {available,cssFont,rasterPhases} from './fonts.js';
const chars=Array.from({length:95},(_,i)=>String.fromCharCode(i+32));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const pause=()=>new Promise(r=>setTimeout(r,0));
const cache=new Map();
let used=0;
async function raster(font,size,opaque=false){
 const key=font+'/'+size+'/'+opaque;if(font!=='Reader Local'&&cache.has(key))return cache.get(key);
 const ctx=surface(512,64).getContext('2d',{alpha:!opaque,willReadFrequently:true});ctx.font=cssFont(font,size);
 const step=ctx.measureText('M').width;
 if(['i','W','0',' '].some(c=>Math.abs(ctx.measureText(c).width-step)>.08))return null;
 const w=Math.ceil(step)+2,height=size+7,S=w+1,area=S*(height+1),table=[],totals=[];
 if(w>29||step<3)return null;
 // Draw a phase in batches. 16 columns and six rows contain all 95 ASCII glyphs.
 ctx.canvas.height=32*6;ctx.font=cssFont(font,size);
 const phases=Number.isInteger(step)?1:rasterPhases(ctx,size,16);
 for(let phase=0;phase<phases;phase++){
  if(due())await checkpoint();
   const all=new Uint16Array(area*chars.length),sums=new Uint32Array(chars.length);
   if(opaque){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,512,192);ctx.fillStyle='#000';
   }else ctx.clearRect(0,0,512,192);
   for(let id=0;id<chars.length;id++)
     ctx.fillText(chars[id],(id%16)*32+2+phase/phases,(id>>4)*32+size);
   const data=ctx.getImageData(0,0,512,192).data;
  for(let id=0;id<chars.length;id++){
   const origin=(id>>4)*32*512+(id%16)*32+1,base=id*area;
   for(let y=0;y<height;y++){let sum=0;for(let x=0;x<w;x++){
    const at=(origin+y*512+x)*4;
    sum+=opaque?255-data[at+1]:data[at+3];all[base+(y+1)*S+x+1]=sum+all[base+y*S+x+1];
   }sums[id]+=sum;}
  }table.push(all);totals.push(sums);
 }
 const bytes=table.length*(table[0].byteLength+totals[0].byteLength);
 const bank={font,size,step,w,height,S,area,table,totals,bytes};
 if(font!=='Reader Local'){
  while(cache.size&&used+bytes>16*1024*1024){
   const oldest=cache.keys().next().value;used-=cache.get(oldest).bytes;cache.delete(oldest);
  }
  cache.set(key,bank);used+=bytes;
 }
 return bank;
}
function slot(b,m,bank,j){
 const advance=m.x+j*m.step,phases=bank.table.length;
 let integer=Math.floor(advance),phase=Math.round((advance-integer)*phases);
 if(phase===phases){integer++;phase=0;}
 const origin=integer-1,start=Math.max(0,Math.floor(origin/b.k)),end=Math.min(b.w-1,Math.floor((origin+bank.w-1)/b.k));
 const cells=[],partial=[],offsets=[];
 for(let c=start;c<=end;c++)for(let r=0;r<b.h;r++){
  const x1=clamp(c*b.k-origin,0,bank.w),x2=clamp((c+1)*b.k-origin,0,bank.w);
  const y1=clamp(r*b.k-m.y,0,bank.height),y2=clamp((r+1)*b.k-m.y,0,bank.height);
  cells.push(r*b.w+c);partial.push((x2-x1)/b.k);
  offsets.push(y2*bank.S+x2,y1*bank.S+x2,y2*bank.S+x1,y1*bank.S+x1);
 }return {start,end,cells,partial,offsets,table:bank.table[phase],totals:bank.totals[phase]};
}
function glyph(s,bank,id,scale){
 const p=new Float32Array(s.cells.length),base=id*bank.area,o=s.offsets,t=s.table;
 for(let i=0;i<p.length;i++)p[i]=((t[base+o[4*i]]-t[base+o[4*i+1]]-t[base+o[4*i+2]]+t[base+o[4*i+3]])&65535)*scale;
 return p;
}
function options(b,m,bank,j,limit){
 const s=slot(b,m,bank,j),scale=m.ink/(255*b.k*b.k),best=[];
 for(let id=0;id<chars.length;id++){
  if(id===0&&(j===0||j===m.count-1))continue;
  const p=glyph(s,bank,id,scale);
  const visible=p.reduce((a,b)=>a+b,0),total=s.totals[id]*scale;
  if(id!==0&&(visible<2||((j===0||j===m.count-1)&&visible<total*.5)))continue;
  let cost=0,norm=0;
  for(let z=0;z<p.length;z++){
   const t=b.values[s.cells[z]];if(t<0)continue;
   const edge=(j===0&&z<b.h)||(j===m.count-1&&z>=(s.end-s.start)*b.h);
   const fraction=edge?1:s.partial[z],weight=fraction===1?1:.18;
   cost+=(p[z]-t*fraction)**2*weight;norm+=weight;
  }best.push({id,p,rough:cost/Math.max(1,norm)});
 }best.sort((a,b)=>a.rough-b.rough);return {s,best:best.slice(0,limit)};
}
// The alignment sweep only needs the lowest score. Avoid sorting 95 objects
// and allocating 95 block arrays for every sampled character of every trial.
function nearest(b,m,bank,j){
 const s=slot(b,m,bank,j),o=s.offsets,t=s.table,scale=m.ink/(255*b.k*b.k);
 const edge=j===0||j===m.count-1;
 let best=Infinity,norm=0;
 for(let i=0;i<s.cells.length;i++){
  if(b.values[s.cells[i]]<0)continue;
  if((j===0&&i<b.h)||(j===m.count-1&&i>=(s.end-s.start)*b.h))s.partial[i]=1;
  norm+=s.partial[i]===1?1:.18;
 }
 for(let id=+edge;id<chars.length;id++){
  let cost=0,visible=0;const base=id*bank.area;
  for(let i=0,q=0;i<s.cells.length;i++,q+=4){
   const v=Math.fround(((t[base+o[q]]-t[base+o[q+1]]-t[base+o[q+2]]+t[base+o[q+3]])&65535)*scale);
   visible+=v;
   const target=b.values[s.cells[i]];if(target<0)continue;
   const part=s.partial[i];
   cost+=(v-target*part)**2*(part===1?1:.18);
   if(cost>=best)break;
  }
  if(id&&(visible<2||(edge&&visible<s.totals[id]*scale*.5)))continue;
  if(cost<best)best=cost;
 }
 return best/Math.max(1,norm);
}
function rough(b,m,bank){
 let total=0;const samples=Math.min(m.count,5);
 for(let j=0;j<samples;j++){
  const pos=Math.round(j*(m.count-1)/(samples-1));total+=Math.sqrt(nearest(b,m,bank,pos));
 }return total/samples;
}
async function decode(b,m,bank){
 let ink=m.ink,text,opts,raw,error=Infinity;
 const alternatives=[];
 for(let pass=0;pass<2;pass++){
  const slots=[],beam=[];opts=[];raw=[];
  for(let j=0;j<m.count;j++){
   if(due())await checkpoint();
   const {s,best}=options(b,{...m,ink},bank,j,24);if(!best.length)return null;slots.push(s);
   opts.push(best.slice(0,10).map(c=>chars[c.id]));raw.push(chars[best[0].id]);const nodes=[];
   for(const c of best){
    let cost=0;for(let z=0;z<c.p.length;z++){const t=b.values[s.cells[z]];if(t>=0)cost+=(c.p[z]-t)**2;}
    let prev=null;
    if(j){
     const before=slots[j-1];let low=Infinity;
     for(const a of beam[j-1]){
      let trial=a.cost;const lo=Math.max(s.start,before.start),hi=Math.min(s.end,before.end);
      for(let col=lo;col<=hi;col++)for(let r=0;r<b.h;r++){
       const t=b.values[r*b.w+col];if(t>=0)trial+=2*a.p[(col-before.start)*b.h+r]*c.p[(col-s.start)*b.h+r]-t*t;
      }if(trial<low){low=trial;prev=a;}
     }cost+=low;
    }nodes.push({...c,cost,prev});
   }beam.push(nodes);
  }
  let node=beam.at(-1).reduce((a,b)=>a.cost<b.cost?a:b);
  const predicted=new Float32Array(b.values.length),path=[],chosen=[];
  for(let j=m.count-1;j>=0;j--){chosen[j]=node;path[j]=chars[node.id];slots[j].cells.forEach((cell,z)=>predicted[cell]+=node.p[z]);node=node.prev;}
  let xy=0,xx=0,sse=0,n=0;
  for(let z=0;z<predicted.length;z++){const t=b.values[z];if(t<0)continue;xy+=t*predicted[z];xx+=predicted[z]**2;sse+=(predicted[z]-t)**2;n++;}
  text=path.join('');error=Math.sqrt(sse/Math.max(1,n));if(!pass)ink=clamp(ink*xy/Math.max(1,xx),65,255);
  if(pass&&error<3.2)for(let j=0;j<m.count;j++)for(const other of beam[j].slice(0,10)){
   if(other.id===chosen[j].id)continue;
   const cells=slots[j].cells;
   let delta=0;
   for(let z=0;z<cells.length;z++){
    const i=cells[z],t=b.values[i];if(t<0)continue;
    const diff=predicted[i]-t;
    delta+=(diff+other.p[z]-chosen[j].p[z])**2-diff**2;
   }
   const rms=Math.sqrt(Math.max(0,(sse+delta)/n));
   if(delta<=Math.min(160,12*cells.length)&&rms<Math.min(3.2,b.max*.07,error+.45))
    alternatives.push({text:text.slice(0,j)+chars[other.id]+text.slice(j+1),error:rms});
  }
 }
 alternatives.sort((a,b)=>a.error-b.error);
 return {x:b.x+m.x,y:b.y,dy:m.y,width:bank.w,height:b.h*b.k,k:b.k,step:m.step,font:m.font,size:m.size,
  text,raw:raw.join(''),options:opts,error,ink,alternatives:alternatives.slice(0,5)};
}
export async function solveLatin(b,opts={},previous=null){
 const fonts=available('latin',opts.font||'auto');if(!fonts.length)throw Error('font');
 if(b.k<3||b.k>6||b.w*b.k>1250)return null;
 const all=[];
 for(const font of fonts)for(let size=opts.size||18;size<=(opts.size||24);size++){
  if(size>b.h*b.k+9||size<(b.h-2)*b.k-3)continue;
  const bank=await raster(font,size);
  if(!bank||bank.step<b.k*(b.k===6?2:1.7))continue;
  const span=b.w*b.k,ink=214;
  for(const step of new Set([bank.step,Math.round(bank.step)])){
   const least=Math.max(2,Math.floor((span-bank.w-b.k)/step)),most=Math.min(100,Math.ceil((span+b.k)/step));
   for(let count=least;count<=most;count++)for(let x=-2;x<=b.k+1;x++){
    if(due())await checkpoint();
    const extent=x+(count-1)*step+bank.w-1;if(extent<span-2*b.k||extent>span+bank.step)continue;
    for(let y=Math.floor(-size*.4);y<=b.h*b.k-size+5;y++){
     const m={font,size,step,count,x,y,ink};m.cost=rough(b,m,bank);all.push(m);
    }
   }
  }await pause();
 }
 all.sort((a,b)=>a.cost-b.cost||a.size-b.size||a.x-b.x);
 let best=null,winner,tries=0;const group=new Map();
 for(const m of all){
  const key=m.font+'/'+m.size;if(!group.has(key))group.set(key,0);if(group.get(key)>=3)continue;group.set(key,group.get(key)+1);
  const v=await decode(b,m,await raster(m.font,m.size));if(v&&(!best||v.error<best.error)){best=v;winner=m;}
  if(best&&best.error<.7)return best;if(++tries>=18)break;await pause();
 }
 // CSS text can use a different rasterizer. Revisit the winning geometry
 // once, keeping its character count and the original acceptance threshold.
 if(best&&best.error<=4){
   const other=await decode(b,winner,await raster(winner.font,winner.size,true));
   if(other&&other.error<best.error)best={...other,opaque:true};
 }
 return best&&best.error<Math.min(3.2,b.max*.07)?best:null;
}
