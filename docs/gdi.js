import {surface} from './platform.js';
import {cssFont} from './fonts.js';
import {alphabets,gdiClusters} from './alphabets.js';

const families=['Arial','Segoe UI','Calibri'];
let packed,profiles;
const banks=new Map();
let language;

// The optional calibration is fetched at boot, just like the vocabulary, so a
// later offline read never requests a font, a renderer or a language from the host.
export function loadGdi(bytes){
  banks.clear();profiles=null;
  packed=bytes?.byteLength<=256*1024?bytes:null;
}

async function unpack(bytes){
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  const reader=stream.getReader(),raw=new Int8Array(1024*1024);
  let length=0;
  for(;;){
    const {value,done}=await reader.read();
    if(done)break;
    if(length+value.length>raw.length){await reader.cancel();throw Error('calibration');}
    raw.set(value,length);length+=value.length;
  }
  const view=new DataView(raw.buffer,0,length);
  let p=0;
  const byte=()=>view.getUint8(p++),word=()=>byte()|byte()<<8;
  const check=value=>{if(!value)throw Error('calibration');};
  check(view.getUint32(0)===0x4d524732);p=4; // MRG2, see tools/build-gdi.cjs
  const count=word();
  const expected=new Set([...Object.values(alphabets).flat().join(''),...gdiClusters]);
  check(count===expected.size);
  const chars=Array.from({length:count},()=>{
    const n=byte();check(n>=1&&n<=3);
    const c=String.fromCharCode(...Array.from({length:n},word));
    check(expected.delete(c));
    return c;
  });
  const result=new Map();
  for(const font of families)for(let size=18;size<=24;size++){
    const h=size+8,n=byte(),splits=[],metrics=new Map(),pairs=new Map();
    check(n<=4);
    for(let j=0;j<n;j++){
      const y=byte();check(y>(splits.at(-1)||0)&&y<h);splits.push(y);
    }
    splits.push(h);
    for(const c of chars){
      if(c.length>1&&font!=='Calibri')continue;
      const advance=byte(),gain=view.getInt8(p++),cut=byte(),weight=word();
      const base=cut?chars[word()]:null;
      check(advance>0&&advance<=32&&gain>=-63&&gain<=105&&cut<h&&(!cut||base));
      check(weight<=(cut||h)*(advance+5)*64&&(weight>0||c===' '));
      const end=p+(cut||h)+(advance+5)*(cut?1:splits.length);
      check(end<=length);
      metrics.set(c,{advance,gain,cut,base,weight,shifts:raw.subarray(p,end)});p=end;
    }
    for(const m of metrics.values())if(m.cut){
      const base=metrics.get(m.base);
      check(base&&!base.cut&&base.advance===m.advance);
    }
    const changes=word();check(changes<=4096);
    for(let i=0;i<changes;i++){
      const left=chars[word()],right=chars[word()],delta=view.getInt8(p++);
      check(left?.length===1&&right?.length===1&&Math.abs(delta)<=8);
      pairs.set(left+right,delta);
    }
    result.set(font+'/'+size,{metrics,splits,pairs});
  }
  check(p===length);
  return result;
}

// Redistribute the ink of the local Canvas glyph between corrected pixel
// boundaries. The stored displacements alone cannot draw a character.
function stretch(values,w,h,from,to,shifts,at,vertical){
  const length=vertical?h:w,step=vertical?w:1,row=new Float32Array(length+1);
  for(let j=from;j<to;j++){
    const origin=vertical?j:w*j;
    for(let u=1;u<=length;u++)row[u]=row[u-1]+values[origin+(u-1)*step];
    let prev=0;
    for(let u=0;u<length;u++){
      const v=Math.min(length,Math.max(0,u+1+shifts[at+u]/12)),i=Math.floor(v);
      const end=Math.max(prev,i===length?row[i]:row[i]+(v-i)*(row[i+1]-row[i]));
      values[origin+u*step]=end-prev;prev=end;
    }
  }
}

function raster(lang,font,size,{metrics,splits,pairs}){
  const chars=alphabets[lang].filter(c=>c.length===1&&metrics.has(c));
  const joined=lang==='proportional'&&font==='Calibri';
  if(joined)chars.push(...gdiClusters);
  chars.sort((a,b)=>Number(!!metrics.get(a).cut)-Number(!!metrics.get(b).cut));
  const cols=16,pitch=40,h=size+8,width=cols*pitch,height=Math.ceil(chars.length/cols)*h;
  const ctx=surface(width,height).getContext('2d',{alpha:false,willReadFrequently:true});
  ctx.font=cssFont(font,size);
  ctx.fillStyle='#f5f5f5';ctx.fillRect(0,0,width,height);ctx.fillStyle='#202020';
  chars.forEach((c,i)=>ctx.fillText(c,i%cols*pitch+3,Math.floor(i/cols)*h+size));
  const pixels=ctx.getImageData(0,0,width,height).data,glyphs=[],bodies=new Map();
  for(const [i,char] of chars.entries()){
    const {advance,cut,base,gain,weight,shifts}=metrics.get(char),w=advance+5,S=w+1;
    if(cut&&!bodies.has(base))continue;
    const values=new Float32Array(w*h),table=new Uint16Array(S*(h+1));
    const start=(Math.floor(i/cols)*h*width+i%cols*pitch+1)*4+1;
    for(let y=0;y<(cut||h);y++)for(let x=0;x<w;x++)
      values[y*w+x]=245-pixels[start+(y*width+x)*4];
    stretch(values,w,cut||h,0,w,shifts,0,true);
    let from=0,at=cut||h;
    for(const to of (cut?[cut]:splits)){
      stretch(values,w,h,from,to,shifts,at,false);at+=w;from=to;
    }
    // A device can paint the same face noticeably lighter or darker. Match
    // the measured total ink only outside the gain's quantization tolerance.
    const mass=values.reduce((total,v)=>total+v,0);
    let scale=255/213*(1+gain/64);
    if(weight&&mass>1){
      const measured=255*weight/(64*mass);
      if(Math.abs(measured/scale-1)>.011)scale=measured;
    }
    for(let q=0;q<values.length;q++)values[q]*=scale;
    if(cut)values.set(bodies.get(base).subarray(w*cut),w*cut);
    else bodies.set(char,values);
    let total=0;
    for(let y=0;y<h;y++){
      let sum=0;
      for(let x=0;x<w;x++){
        sum+=Math.round(values[y*w+x]);
        table[(y+1)*S+x+1]=sum+table[y*S+x+1];
      }
      total+=sum;
    }
    const inner=[];
    if(char.length>1){
      // A joined run has one measured advance. Keep the last glyph aligned
      // with the next letter even if three letters shape differently from two.
      if(char.length===3)inner.push(metrics.get(char.slice(0,2)).advance-metrics.get(char[1]).advance);
      inner.push(advance-metrics.get(char.at(-1)).advance);
      if(inner[0]<=0||inner[0]>=advance||(inner.length===2&&inner[1]<=inner[0]))continue;
    }
    glyphs.push({char,advance,w,h,S,tables:[table],totals:[total],inner,integer:true});
  }
  return {glyphs,font,size,integer:true,joined,byChar:new Map(glyphs.map(g=>[g.char,g])),
    kern:(a,b)=>pairs.get(a.at(-1)+b[0])||0};
}

export async function gdiBank(lang,font,size){
  if(!packed||!families.includes(font))return null;
  // At most 21 one-phase banks for a single active alphabet.
  if(language!==lang){banks.clear();language=lang;}
  const key=font+'/'+size;
  if(banks.has(key))return banks.get(key);
  profiles??=unpack(packed).catch(()=>null);
  const data=(await profiles)?.get(key);
  if(!data)return null;
  const atlas=raster(lang,font,size,data);
  banks.set(key,atlas);
  return atlas;
}
