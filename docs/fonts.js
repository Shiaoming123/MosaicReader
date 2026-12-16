import {surface,faces,due,checkpoint} from './platform.js';
// Everything used below is shipped with this site or comes from the device.
// No font inventory, network font lookup or font file is sent back to the host.
const frequency=new Map(),pairs=new Map(),alphabets=new Map();
const installed=new Map(), atlases=new Map();
export const pair=(a,b)=>pairs.get(a*65536+b)||0;
export const prior=c=>frequency.get(c)||0;
export const portable="Reader SC";
const mono="monospace";
const proportional=['Arial','Segoe UI','Calibri','sans-serif','serif'];
export const variableWidth=lang=>fontFamilies[lang]===proportional;
export const fontFamilies={
  zh:['Microsoft YaHei','SimSun','SimHei',portable,'PingFang SC','sans-serif','serif'],
  tw:['Microsoft JhengHei','PMingLiU','PingFang TC','sans-serif','serif'],
  ja:['Yu Gothic','MS Gothic','Hiragino Sans','sans-serif','serif'],
  ko:['Malgun Gothic','Apple SD Gothic Neo','sans-serif','serif'],
  latin:['Consolas','Courier New',mono],
  proportional,cyrillic:proportional,greek:proportional
};
let custom=false;

export async function loadAssets(vocabulary,face){
  const data=new DataView(vocabulary);
  if(data.getUint32(0)!==0x4d525631)throw Error('assets'); // MRV1
  const count=data.getUint16(4,true);
  if(!count || count>12000)throw Error('assets');
  const letters=[];
  let p=6;
  function variable(){
    let n=0;
    for(let shift=0;shift<=28;shift+=7){
      const b=data.getUint8(p++);
      n+=(b&127)*2**shift;
      if(b<128)return n;
    }
    throw Error('assets');
  }
  for(let n=0;n<count;n++){
    const code=data.getUint16(p,true);p+=2;
    letters.push(String.fromCharCode(code));
    frequency.set(code,Math.log1p(variable()));
    const runs=variable();
    let next=0;
    for(let j=0;j<runs;j++){
      next+=variable();
      pairs.set(code*65536+next,Math.min(10,Math.log1p(variable()+15)*.85));
    }
  }
  if(p!==data.byteLength)throw Error('assets');
  alphabets.set('zh',letters);
  if(face){
    const f=await new FontFace(portable,face).load();
    faces.add(f);
  }
}
let local;
export async function customFace(bytes){
  const face=bytes?await new FontFace("Reader Local",bytes).load():null;
  if(local)faces.delete(local);
  installed.clear();atlases.clear();used=0;custom=Boolean(face);
  local=face;
  if(local)faces.add(local);
}
function characters(name){
  if(alphabets.has(name))return alphabets.get(name);
  let text='';
  if(name==='latin'){
    text=" etaoinshrdlucmfwypvbgkjqxzETAOINSHRDLUCMFWYPVBGKJQXZ0123456789";
    for(let a=33;a<127;a++)text+=String.fromCharCode(a);
  }else if(name==='ko'){
    text='이그저것나우리는다한글사람대한국어안녕하세요일시고가에지로도있을수의서들합니다좋오내음날랑해정시다자모이야기';
    for(let a=0xac00;a<=0xd7a3;a++)text+=String.fromCharCode(a);
  }else{
    const ja=name==='ja';
    const d=new TextDecoder(ja?'shift_jis':'big5');
    if(ja){
      text+='々〇ヶー・';
      for(let i=0x3041;i<=0x30fe;i++){
        if(i<0x3097||i>=0x309d)text+=String.fromCharCode(i);
      }
    }
    const rest=[];
    for(let hi=ja?0x81:0xa4;hi<=(ja?0xea:0xf9);hi++){
      const bytes=new Uint8Array([hi,0]);
      for(let lo=0x40;lo<=0xfe;lo++){
        bytes[1]=lo;
        const c=d.decode(bytes);
        if(c.length===1 && c>='一'&&c<='鿿')rest.push(c);
      }
    }
    rest.sort((a,b)=>prior(b.charCodeAt(0))-prior(a.charCodeAt(0)));
    text+=rest.join('');
  }
  if(name!=='latin')text='，。！？、：；「」『』（）…'+text;
  const letters=Array.from(new Set(text));
  alphabets.set(name,letters);
  return letters;
}
export function cssFont(name,size){
  return size+'px '+(name==='sans-serif'||name==='serif'||name===mono?name:'"'+name+'"');
}

// Detect the quarter-pixel placement used by some Canvas backends. Rounding
// to a finer phase first can move a glyph across a real raster boundary.
// Use a spare row before the atlas is drawn. Keep the finer table on other
// backends or if this particular font does not show a clear pattern.
export function rasterPhases(ctx,size,fallback){
  const width=32,offsets=[0,1,2,4,5,6,8,9,10,12,13,14,16];
  ctx.fillStyle='#fff';
  offsets.forEach((p,i)=>ctx.fillText('M',width*i+2+p/16,size));
  ctx.fillStyle='#000';
  const stride=width*offsets.length;
  const data=new Uint32Array(ctx.getImageData(0,0,stride,32).data.buffer);
  function same(a,b){
    for(let y=0;y<32;y++)for(let x=0;x<width;x++){
      const pos=y*stride+x;
      if(data[pos+width*a]!==data[pos+width*b])return false;
    }
    return true;
  }
  for(let i=1;i<offsets.length;i++){
    const unchanged=Math.round(offsets[i-1]/4)===Math.round(offsets[i]/4);
    if(same(i-1,i)!==unchanged)return fallback;
  }
  return 4;
}
function probe(name,lang){
  const key=name+lang;
  if(installed.has(key))return installed.get(key);
  const sample={ko:'서울오늘',ja:'けなネ水',latin:'Mx7ab',proportional:'Mx7ab',
    greek:'ΣλιΘω',cyrillic:'ЖіїМы'}[lang]||'晴湖天風';
  const ctx=surface(160,40).getContext('2d',{willReadFrequently:true});
  // A missing family silently draws the fallback. Do not label that rendering
  // as the requested font, or spend a search pass on the substitute.
  if(![portable,mono,'sans-serif','serif'].includes(name)){
    const widths=['monospace','serif'].map(fallback=>{
      ctx.font=cssFont(name,26)+','+fallback;
      return ctx.measureText('Mi0W178').width;
    });
    if(Math.abs(widths[0]-widths[1])>.01){installed.set(key,null);return null;}
  }
  ctx.font=cssFont(name,26);
  const widths=[...sample].map(c=>ctx.measureText(c).width);
  const spread=Math.max(...widths)-Math.min(...widths);
  if((lang==='latin'&&spread>.1)||(variableWidth(lang)&&spread<=.1)){
    installed.set(key,null);return null;
  }
  const hashes=[...sample].map(c=>{
    ctx.clearRect(0,0,160,40);ctx.fillText(c,3,30);
    const a=ctx.getImageData(0,0,40,40).data;
    let h=0;for(let i=3;i<a.length;i+=4)h=(Math.imul(h,31)+a[i])|0;
    return h;
  });
  const value=new Set(hashes).size<3?null:hashes.join('.');
  installed.set(key,value);return value;
}
export function available(lang,requested){
  if(requested==='local')return custom?['Reader Local']:[];
  const names=fontFamilies[lang];
  const seen=new Set(),result=[];
  for(const name of names){
    if(requested && requested!=='auto' && name!==requested)continue;
    const hash=probe(name,lang);
    if(hash && !seen.has(hash)){seen.add(hash);result.push(name);}
  }
  return result;
}

// Summed-area tables turn any block integral into four array reads.
// A block can sum to at most 8*8*255. Store cumulative sums modulo 65536
// and take the same modulus after subtraction to recover the exact block sum.
const budget=40*1024*1024;
let used=0;
export async function atlas(lang,font,size,partial=false,phase=0){
  const chars=characters(lang);
  const key=[lang,font,size,phase].join('/');
  const id=key+(partial?'/p':'');
  if(atlases.has(id)){
    const bank=atlases.get(id);
    atlases.delete(id);atlases.set(id,bank);return bank;
  }
  const n=partial?Math.min(chars.length,lang==='ko'?260:lang==='ja'?320:208):chars.length;
  const ctx=surface(2048,128).getContext('2d',{willReadFrequently:true});
  ctx.font=cssFont(font,size);
  ctx.fillStyle='#000';
  const step=lang==='latin'?ctx.measureText('M').width:lang==='ja'?Math.round(ctx.measureText('日').width):size;
  const w=Math.ceil(step),height=Math.min(size+7,32),S=w+1,area=S*(height+1);
  const table=new Uint16Array(area*n),valid=new Uint8Array(n);
  const codes=new Uint16Array(n),weights=new Float32Array(n);
  for(let base=0;base<n;base+=256){
    if(due())await checkpoint();
    ctx.clearRect(0,0,2048,128);
    for(let i=0;i<256&&base+i<n;i++)
      ctx.fillText(chars[base+i],(i%64)*32+2+phase,(i>>6)*32+size);
    const pixels=ctx.getImageData(0,0,2048,128).data;
    for(let i=0;i<256&&base+i<n;i++){
      const j=i+base,origin=j*area;
      const start=(((i>>6)*32*2048+(i%64)*32+2)<<2)+3;
      for(let y=0;y<height;y++){
        let total=0,q=origin+(y+1)*S+1,px=start+y*8192;
        for(let x=0;x<w;x++,q++,px+=4){
          total+=pixels[px];
          table[q]=total+table[q-S];
        }
      }
      codes[j]=chars[j].charCodeAt(0);weights[j]=prior(codes[j]);
      valid[j]=+(table[origin+area-1]>0||codes[j]===32);
    }
  }
  const bank={n,chars,codes,weights,valid,step,w,height,S,area,table};
  const bytes=table.byteLength;
  while(atlases.size && used+bytes>budget){
    const first=atlases.keys().next().value;
    used-=atlases.get(first).table.byteLength;
    atlases.delete(first);
  }
  atlases.set(id,bank);used+=bytes;
  return bank;
}
