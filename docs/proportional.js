import {verify,verifyAt} from './verify.js';
import {surface,due,checkpoint} from './platform.js';
import {available,cssFont,rasterPhases} from './fonts.js';

const ascii=Array.from({length:95},(_,i)=>String.fromCharCode(32+i));
const extra='àâäãåæçéèêëîïôöõøùûüÿœÀÂÄÃÅÆÇÉÈÊËÎÏÔÖÕØÙÛÜŸŒáíóúñ¿¡ÁÍÓÚÑßẞ'+
  'ąęćłńśźżĄĘĆŁŃŚŹŻčďěňřšťůžČĎĚŇŘŠŤŮŽğışİĞŞ’–—';
const symbols=ascii.filter(c=>!/[A-Za-z]/.test(c)).concat([...'’“”–—«»']);
const alphabets={
  proportional:[...ascii,...extra,'ff','fi','fl','ffi','ffl'],
  cyrillic:[...symbols,...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯҐЄІЇабвгдеёжзийклмнопрстуфхцчшщъыьэюяґєії№'],
  greek:[...symbols,...'ΑΒΓΔΕΖΗΘΙΚΛΜΝΞΟΠΡΣΤΥΦΧΨΩΆΈΉΊΌΎΏΪΫαβγδεζηθικλμνξοπρσςτυφχψωάέήίόύώϊϋΐΰ·']
};
const cache=new Map();
const budget=16*1024*1024;
let cacheBytes=0;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));

async function bank(lang,font,size,opaque=false,firstOnly=false){
  const key=lang+'/'+font+'/'+size+'/'+opaque,letters=alphabets[lang];
  if(font!=='Reader Local'&&cache.has(key)){
    const bank=cache.get(key);
    cache.delete(key);cache.set(key,bank);
    return bank;
  }
  // Paint a complete subpixel phase in one canvas read. Several fonts shape
  // fi and fl differently from the two separate glyphs. Keep both segmentations.
  const cols=16,pitch=48,h=size+8,width=pitch*cols,height=Math.ceil(letters.length/cols)*h;
  const ctx=surface(width,height).getContext('2d',{alpha:!opaque,willReadFrequently:true});
  ctx.font=cssFont(font,size);
  if(opaque)ctx.fontKerning='normal';
  const glyphs=letters.map(char=>{
    const advance=ctx.measureText(char).width,w=Math.min(pitch,Math.ceil(advance)+5);
    const inner=Array.from({length:char.length-1},(_,i)=>ctx.measureText(char.slice(0,i+1)).width);
    return {char,advance,w,h,S:w+1,tables:[],totals:[],inner};
  }).filter(g=>g.advance>0&&(!g.inner.length||g.inner.at(-1)<g.advance));
  let bytes=0;
  const phases=firstOnly?1:rasterPhases(ctx,size,8);
  for(let phase=0;phase<phases;phase++){
    if(due())await checkpoint();
    if(opaque){
      ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle='#000';
    }else ctx.clearRect(0,0,width,height);
    glyphs.forEach((g,i)=>ctx.fillText(g.char,i%cols*pitch+2+phase/phases,Math.floor(i/cols)*h+size));
    const pixels=ctx.getImageData(0,0,width,height).data;
    glyphs.forEach((g,i)=>{
      const {w,S}=g,table=new Uint16Array(S*(h+1));
      const start=(Math.floor(i/cols)*h*width+i%cols*pitch)*4+3;
      let total=0;
      for(let y=0;y<h;y++){
        let sum=0,index=(y+1)*S+1,px=start+y*width*4;
        for(let x=0;x<w;x++,index++,px+=4){
          sum+=opaque?255-pixels[px-2]:pixels[px];
          table[index]=sum+table[index-S];
        }
        total+=sum;
      }
      bytes+=table.byteLength;
      g.tables.push(table);g.totals.push(total);
    });
  }
  const pairs=new Map(),advances=new Map(glyphs.map(g=>[g.char,g.advance]));
  const result={font,size,glyphs,bytes,kern(a,b){
    const key=a+'\0'+b;
    if(!pairs.has(key))pairs.set(key,ctx.measureText(a+b).width-advances.get(a)-advances.get(b));
    return pairs.get(key);
  }};
  if(!firstOnly&&font!=='Reader Local'){
    while(cache.size&&cacheBytes+bytes>budget){
      const first=cache.keys().next().value;
      cacheBytes-=cache.get(first).bytes;cache.delete(first);
    }
    cache.set(key,result);cacheBytes+=bytes;
  }
  return result;
}

function stamp(b,g,x,y,ink){
 const phases=g.tables.length;
 let integer=Math.floor(x),phase=Math.round((x-integer)*phases);if(phase===phases){phase=0;integer++;}
 const origin=integer-2,t=g.tables[phase],lo=Math.max(0,Math.floor(origin/b.k)),hi=Math.min(b.w-1,Math.floor((origin+g.w-1)/b.k)),p=[];
 // Exclude a missing accent or descender only when there is a measured
 // blank row outside the band. Allow one pixel of antialiasing overshoot.
 if(b.clearAbove&&y<0){
   const end=clamp(-y,0,g.h),start=clamp(-y-b.k,0,g.h);
   if(((t[end*g.S+g.w]-t[start*g.S+g.w])&65535)>255)return null;
 }
 if(b.clearBelow&&y+g.h>b.h*b.k){
   const start=clamp(b.h*b.k-y,0,g.h),end=clamp(b.h*b.k-y+b.k,0,g.h);
   if(((t[end*g.S+g.w]-t[start*g.S+g.w])&65535)>255)return null;
 }
 for(let c=lo;c<=hi;c++)for(let r=0;r<b.h;r++){
  const l=clamp(c*b.k-origin,0,g.w),u=clamp((c+1)*b.k-origin,0,g.w),a=clamp(r*b.k-y,0,g.h)*g.S,z=clamp((r+1)*b.k-y,0,g.h)*g.S;
  const v=((t[z+u]-t[a+u]-t[z+l]+t[a+l])&65535)*ink/(255*b.k*b.k);
  if(v)p.push([r*b.w+c,v]);
 }
 // A trailing glyph outside the observed band can give the same score as an
 // empty suffix. Require most of every non-space glyph to actually be visible.
 const total=g.totals[phase]*ink/(255*b.k*b.k);
 if(g.char!==' '&&(!total||p.reduce((sum,cell)=>sum+cell[1],0)<total*.60))return null;
 return p;
}
function cost(b,p,from,to){let s=0;for(let c=from;c<to;c++)for(let r=0;r<b.h;r++){const i=r*b.w+c,t=b.values[i];if(t>=0)s+=(p[i]-t)**2;}return s;}
// Keep candidate rows compact. A trial stores just the new ink. Only surviving
// paths materialize a complete pixel buffer, once, before the next expansion.
async function decode(b,m,bank,width=24,preview=false){
  const span=b.w*b.k,templates=new Map(),buckets=new Map(),finals=[];
  const target=preview?Math.min(b.w-1,Math.ceil(28/b.k)):b.w;
  let prefixBest=Infinity;
  const start=Math.floor(m.x/2);
  buckets.set(start,[{text:'',x:m.x,score:0,end:0,offsets:[],base:new Float32Array(b.values.length),patch:[]}]);
  for(let position=start;position<=Math.ceil(span/2);position++){
    if(due())await checkpoint();
    const beam=buckets.get(position);
    if(!beam)continue;
    buckets.delete(position);
    const seen=new Set();
    for(const node of beam.sort((a,b)=>a.score-b.score)){
      const last=node.text.at(-1),key=Math.round(node.x*8)+'/'+last;
      if(seen.has(key)||node.text.length>=96)continue;
      if(seen.size>=width)break;
      seen.add(key);
      const base=node.base.slice();
      for(const [i,v] of node.patch)base[i]+=v;
      const prefix=[0];
      const prior=end=>{
        for(let col=node.end+prefix.length-1;col<end;col++)
          prefix.push(prefix.at(-1)+cost(b,base,col,col+1));
        return node.score+prefix[end-node.end];
      };
      for(const g of bank.glyphs){
        if((g.char===' '&&(!last||last===' '))||node.text.length+g.char.length>96)continue;
        const x=node.x+(last?bank.kern(last,g.char):0),advance=x+g.advance;
        if(x<=m.x+(node.offsets.at(-1)??-1)||advance>span+b.k+4||advance<=node.x)continue;
        const cacheKey=g.char+'/'+Math.round(x*g.tables.length);
        let patch=templates.get(cacheKey);
        if(patch===undefined){
          patch=stamp(b,g,x,m.y,214);
          if(templates.size>=4096)templates.clear();
          templates.set(cacheKey,patch);
        }
        if(!patch)continue;
        const end=clamp(Math.floor((advance-2)/b.k),node.end,target);
        let score=prior(end);
        const finish=!preview&&g.char!==' '&&advance>=span-b.k-3;
        let total=finish?prior(b.w):0;
        for(const [i,v] of patch){
          const t=b.values[i];if(t<0)continue;
          const diff=v*(2*(base[i]-t)+v);
          if(i%b.w<end)score+=diff;
          if(finish)total+=diff;
        }
        if(preview){
          if(end===target){prefixBest=Math.min(prefixBest,score);continue;}
          if(score>prefixBest||score>64*Math.max(1,end)*b.h)continue;
        }
        if(finish&&(finals.length<12||total<finals.at(-1).total)){
          finals.push({text:node.text+g.char,offsets:node.offsets.concat(x-m.x,g.inner.map(a=>x-m.x+a),advance-m.x),total});
          finals.sort((a,b)=>a.total-b.total);
          if(finals.length>12)finals.pop();
        }
        const at=Math.floor(advance/2);
        if(advance>=span+1||at<=position)continue;
        const list=buckets.get(at)||[];
        if(score>=(list.cap??Infinity))continue;
        list.push({text:node.text+g.char,x:advance,base,patch,score,end,offsets:node.offsets.concat(x-m.x,g.inner.map(a=>x-m.x+a))});
        if(list.length>=width*12){
          list.sort((a,b)=>a.score-b.score);list.length=width*3;
          list.cap=list.at(-1).score;
        }
        buckets.set(at,list);
      }
    }
  }
  return preview?prefixBest/(target*b.h):finals;
}
// Use only columns covered by the first glyph for alignment. A narrow initial
// (e.g. i, ¡ or a quote) may supply just one full column. In the shared column
// only excess ink counts, since the next glyph can still add ink there.
function probeStart(b,atlas,x,y){
  const {w,h,k,values}=b,scale=214/(255*k*k);
  let best=Infinity;
  for(const g of atlas.glyphs){
    if(g.char===' ')continue;
    const advance=x+g.advance;
    // Allow the next character to kern back into the final two pixels.
    const end=Math.min(w,Math.floor((advance>=2*k?advance-2:advance)/k));
    if(end<1)continue;
    const shared=end<w&&advance>end*k,origin=x-2,t=g.tables[0],S=g.S;
    let cost=0,visible=0;
    const norm=end*h,limit=best*norm;
    for(let c=0;c<end+Number(shared)&&cost<limit;c++){
      const l=clamp(c*k-origin,0,g.w),u=clamp((c+1)*k-origin,0,g.w);
      for(let r=0;r<h;r++){
        const a=clamp(r*k-y,0,g.h)*S,z=clamp((r+1)*k-y,0,g.h)*S;
        const sum=(t[z+u]-t[a+u]-t[z+l]+t[a+l])&65535;
        visible+=sum;
        const target=values[r*w+c];
        if(target<0)continue;
        const diff=sum*scale-target;
        if(c<end||diff>0)cost+=diff*diff;
      }
    }
    if(visible>0&&visible>=g.totals[0]*.60)best=Math.min(best,cost/norm);
  }
  return best;
}

async function starts(b,atlas){
 const {font,size}=atlas,local=[];
 for(let x=-4;x<=b.k+1;x++)for(let y=Math.floor(-size*.4);y<=b.h*b.k-size+6;y++){
  if(due())await checkpoint();
  const cost=probeStart(b,atlas,x,y);
  if(Number.isFinite(cost))local.push({font,size,x,y,cost});
 }
 return local.sort((a,b)=>a.cost-b.cost);
}

// CSS can use opaque rasterization and normal kerning. After a rejected
// line, probe just the integer phase. Expand at most eight promising starts
// and run at most two more full decodes with the original error threshold.
async function paperModels(b,lang,sizes){
 const candidates=[],shortlist=[];
 let reserve=null;
 for(const {font,size} of sizes){
   const atlas=await bank(lang,font,size,true,true);
   const local=await starts(b,atlas);
   for(const m of local.slice(0,3))if(m.cost<8)candidates.push(m);
 }
 for(const m of candidates.sort((a,b)=>a.cost-b.cost).slice(0,8)){
   const atlas=await bank(lang,m.font,m.size,true);
   const cost=await decode(b,m,atlas,6,true);
   if(cost<32)shortlist.push({...m,cost,opaque:true});
   // The short beam may run out of paths even for the best initial glyph.
   // Reserve one of the two slots for this otherwise untested geometry.
   else if(m===candidates[0]&&cost===Infinity)reserve={...m,opaque:true};
 }
 const result=shortlist.sort((a,b)=>a.cost-b.cost).slice(0,reserve?1:2);
 if(reserve)result.push(reserve);
 return result;
}

// A combining mark can be lost when two paths merge at the next glyph.
// Recheck only close pixel candidates that preserve the original spacing.
// This improves the review list without changing the first reading.
function checkMarks(b,best,atlas,ranks,baseline,verified){
 const {m,text,offsets,opaque}=best,trials=[];
 const samePair=(left,right,otherLeft,otherRight)=>
   atlas.kern(left,right)===atlas.kern(otherLeft,otherRight);
 for(let j=0;j<text.length;j++){
   const original=text[j],base=original.normalize('NFD')[0];
   const current=atlas.glyphs.find(g=>g.char===original);
   for(const {char,cost} of ranks[j]){
     if(char===original||cost>baseline+160||char.normalize('NFD')[0]!==base)continue;
     const alternate=atlas.glyphs.find(g=>g.char===char);
     if(alternate.advance!==current.advance)continue;
     if(j&&!samePair(text[j-1],original,text[j-1],char))continue;
     if(j+1<text.length&&!samePair(original,text[j+1],char,text[j+1]))continue;
     const value=text.slice(0,j)+char+text.slice(j+1);
     trials.push({text:value,cost});
   }
 }
 for(const {text:value} of trials.sort((a,b)=>a.cost-b.cost).slice(0,4)){
   const fit=verifyAt(b,m,value,opaque);
   if(fit.error<(verified.get(value)?.error??Infinity))
     verified.set(value,{...fit,text:value,m,offsets});
 }
}

export async function solveProportional(b,opts={},previous=null){
 if(b.k<3||b.k>5||b.w*b.k>1000||b.w<4||b.h<2||b.max<24||(opts.size&&(opts.size<18||opts.size>24)))return null;
 const lang=opts.lang||'proportional';
 const fonts=available(lang,opts.font||'auto');if(!fonts.length)throw Error('font');
 const models=[],retry=[],sizes=[];
 for(const font of fonts)for(let size=opts.size||18;size<=(opts.size||24);size++){
  if(size>b.h*b.k+9||size<(b.h-2)*b.k-3)continue;
  const atlas=await bank(lang,font,size);
  sizes.push({font,size});
  const local=await starts(b,atlas);
  // One narrow stroke often matches several families. Compare the same
  // number of observed columns before committing to a full-line decode.
  for(const [i,m] of local.slice(0,6).entries()){
    if(i>=2&&m.cost>Math.max(16,local[0].cost*2))break;
    const prefix=m.cost<=64?await decode(b,m,atlas,3,true):Infinity;
    const model={...m,cost:Number.isFinite(prefix)?prefix:1e4+m.cost};
    if(m.cost<8&&prefix>Math.max(32,6*m.cost))
      retry.push({model,first:m.cost});
    if(i<2||Number.isFinite(prefix))
      models.push(model);
  }
 }
 // Several narrow glyphs can share the first column. Recheck a bounded
 // number of promising starts only if the short beam found no strong fit.
 if(!models.some(m=>m.cost<16)){
   for(const {model} of retry.sort((a,b)=>a.first-b.first).slice(0,12)){
     const atlas=await bank(lang,model.font,model.size);
     const prefix=await decode(b,model,atlas,8,true);
     if(prefix<model.cost){
       model.cost=prefix;
       if(!models.includes(model))models.push(model);
     }
   }
 }
 models.sort((a,b)=>a.cost-b.cost);
 let best=null;
 const verified=new Map(),limit=Math.min(1.2,b.max*.045);
 const inspect=async m=>{
  const atlas=await bank(lang,m.font,m.size,m.opaque),finals=await decode(b,m,atlas);
  for(const candidate of finals){
   const fit=verify(b,m,candidate.text),v={...candidate,...fit,m:{...m,x:fit.x,y:fit.y}};
   if(!best||fit.error<best.error)best=v;
   if(!verified.has(v.text)||fit.error<verified.get(v.text).error)verified.set(v.text,v);
  }
 };
 for(const m of models.slice(0,12)){
   await inspect(m);
   if(best&&best.error<.8)break;
 }
 if(!best||best.error>limit){
  for(const m of await paperModels(b,lang,sizes)){
    await inspect(m);
    if(best&&best.error<.8)break;
  }
 }
 if(!best||best.error>limit)return null;
 const {m,text,offsets,error,opaque}=best,atlas=await bank(lang,m.font,m.size,opaque);
 const prediction=new Float32Array(b.values.length);for(let j=0;j<text.length;j++)for(const [i,v] of stamp(b,atlas.glyphs.find(g=>g.char===text[j]),m.x+offsets[j],m.y,best.ink)||[])prediction[i]+=v;
 const ranks=[...text].map((char,j)=>{
  const current=atlas.glyphs.find(g=>g.char===char),original=stamp(b,current,m.x+offsets[j],m.y,best.ink),rank=[];
  for(const g of atlas.glyphs){
   if(g.char.length>1||Math.abs(g.advance-current.advance)>1)continue;
   const patch=stamp(b,g,m.x+offsets[j],m.y,best.ink);if(!patch||!original)continue;
   const p=prediction.slice();for(const [i,v] of original)p[i]-=v;
   for(const [i,v] of patch)p[i]+=v;
   rank.push({char:g.char,cost:cost(b,p,0,b.w)});
  }
  return rank.sort((a,b)=>a.cost-b.cost).slice(0,9);
 });
 checkMarks(b,best,atlas,ranks,cost(b,prediction,0,b.w),verified);
 const options=ranks.map((rank,j)=>Array.from(new Set([text[j],...rank.map(a=>a.char)])));
 const alternatives=[...verified.values()].filter(v=>v.text!==text&&v.m.font===m.font&&v.m.size===m.size&&
    v.error<=Math.min(limit,error+.42)).sort((a,b)=>a.error-b.error).slice(0,5)
    .map(v=>({text:v.text,offsets:v.offsets,error:v.error,x:b.x+v.x,opaque:v.opaque}));
 return {alternatives,x:b.x+m.x,y:b.y,width:offsets.at(-1),height:b.h*b.k,k:b.k,step:offsets.at(-1)/text.length,font:m.font,size:m.size,dy:m.y,text,raw:text,options,offsets,error,opaque,ink:best.ink};
}
