import {atlas,cssFont} from './fonts.js';
import {surface,due,checkpoint} from './platform.js';
import {slice,bestMatches} from './scoring.js';
import {verify} from './verify.js';

const byCost=(a,b)=>a.cost-b.cost;
const narrow=' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz:.,!%/+_-?()';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));

// A span containing spaces or digits need not be an integer number of CJK
// advances. Use the two ends independently to estimate typeface and baseline.
async function align(b,opts,fonts){
  const span=b.k*b.w,models=[];
  for(const font of fonts)for(let size=opts.size||15;size<=(opts.size||26);size++){
    if(size<b.k*2.5||size>b.h*b.k+6||size<(b.h-2)*b.k-1||span<2*size-5)continue;
    const bank=await atlas(opts.lang,font,size,true),step=bank.step;
    const ink=214,scale=ink/(255*b.k*b.k),choices=[];
    for(let y=Math.floor(-size*.34);y<=b.h*b.k-size+Math.ceil(size*.13)+1;y++){
      if(due())await checkpoint();
      const measure=(x,first,last)=>{
        const s=slice(b,bank,{x:x-(first?0:step),y,step,count:last?2:3},first?0:1);
        if(s.norm<2)return Infinity;
        const top=bestMatches(s,bank,scale,1);
        return Math.sqrt(top.scores[0]/s.norm);
      };
      let right=Infinity;
      for(let x=span-step-b.k;x<=span-step+4;x++){
        const cost=measure(x,false,true)+(span>step*3?.45*measure(x-step,false,false):0);
        right=Math.min(right,cost);
      }
      for(let x=-4;x<=b.k;x++){
        const cost=measure(x,true,false)+(span>step*3?.65*measure(x+step,false,false):0);
        choices.push({font,size,step,x,y,ink,cost:cost+right*.76});
      }
    }
    if(choices.length)models.push({choices:choices.sort(byCost).slice(0,8),cost:choices[0].cost});
  }
  return models.sort(byCost);
}

// Render only the most plausible full-width glyphs at the current subpixel
// position. Narrow candidates use their measured advances, including spaces.
function painter(b,m,bank){
  const {w,h,k,values}=b,span=w*k;
  const pitch=48,band=h*k+24,width=pitch*16,height=band*8;
  const ctx=surface(width,height).getContext('2d',{willReadFrequently:true});
  ctx.font=cssFont(m.font,m.size);
  const advances=Array.from(narrow,c=>ctx.measureText(c).width);
  const scale=m.ink/(255*k*k);
  return node=>{
    const {x,carry}=node,start=Math.max(0,Math.floor(x/k));
    let wide=[];
    if(x+m.step<=span+6){
      const s=slice(b,bank,{x:Math.round(x),y:m.y,count:2,step:m.step},0);
      if(start===s.start&&carry){
        for(let r=0;r<h;r++)if(s.weight[r])s.target[r]=Math.max(0,s.target[r]-carry[r]);
      }
      const best=bestMatches(s,bank,scale,20);
      wide=Array.from(best.ids.subarray(0,best.used),id=>bank.chars[id]);
    }
    const chars=node.text?wide.concat([...narrow]):wide;
    if(!chars.length)return [];
    const rows=Math.ceil(chars.length/16)*band;
    ctx.clearRect(0,0,width,rows);
    for(let i=0;i<chars.length;i++)
      ctx.fillText(chars[i],(i%16)*pitch+8+x-start*k,(i>>4)*band+12+m.size+m.y);
    const pixels=ctx.getImageData(0,0,width,rows).data;
    const choices=[];
    for(let id=0;id<chars.length;id++){
      const c=chars[id],full=id<wide.length;
      if(c===' '&&node.text.endsWith(' '))continue;
      const step=full?m.step:advances[id-wide.length],next=x+step;
      if(step<2||next>span+6)continue;
      const end=clamp(Math.floor(next/k),start,w);
      const shared=end<w&&next>end*k,tail=new Float32Array(h);
      const origin=((id>>4)*band+12)*width+(id%16)*pitch+8;
      let cost=0,excess=0,visible=0;
      for(let col=start;col<end+(shared?1:0);col++)for(let r=0;r<h;r++){
        const t=values[r*w+col];
        if(t<0)continue;
        let sum=0;
        for(let y=0;y<k;y++){
          let pos=(origin+(r*k+y)*width+(col-start)*k)*4+3;
          for(let u=0;u<k;u++,pos+=4)sum+=pixels[pos];
        }
        visible+=sum;
        const p=sum*scale+(col===start&&carry?carry[r]:0);
        // Score a shared column once, after the next glyph is added.
        if(col===end){tail[r]=p;excess+=Math.max(0,p-t)**2;}
        else cost+=(p-t)**2;
      }
      if(c!==' '&&visible*scale<4)continue;
      choices.push({c,full,step,next,tail,cost,cells:(end-start)*h,estimate:cost+excess});
    }
    return choices;
  };
}

async function readLine(b,m,bank){
  const span=b.w*b.k,paint=painter(b,m,bank);
  const matches=[];
  let states=[{x:m.x,text:'',offsets:[0],options:[],cost:0,wide:0}],best=null;
  for(let j=0;states.length&&j<80;j++){
    if(due())await checkpoint();
    const pending=[];
    for(const node of states){
      const choices=paint(node).sort((a,b)=>a.estimate-b.estimate);
      for(const v of choices){
        if(v.estimate>36*Math.max(b.h,v.cells))continue;
        const cost=node.cost+v.cost,text=node.text+v.c,wide=node.wide+Number(v.full);
        const columns=Math.min(b.w,Math.floor(v.next/b.k));
        if(cost>25*columns*b.h)continue;
        const options=choices.filter(a=>a.full===v.full&&Math.abs(a.step-v.step)<=1).slice(0,10).map(a=>a.c);
        const state={text,wide,x:v.next,cost,carry:v.tail,offsets:node.offsets.concat(v.next-m.x),
          options:node.options.concat([options])};
        if(v.next>span-b.k-1&&v.c!==' '&&wide>=2&&wide<text.length){
          const fit=verify(b,m,text);
          if(fit.error<=1.35)matches.push({text,offsets:state.offsets,x:b.x+fit.x,error:fit.error,opaque:fit.opaque});
          if(!best||fit.error<best.error)best={...state,...fit};
        }
        if(v.next<span-1)pending.push(state);
      }
    }
    if(best&&best.error<.65)break;
    const seen=new Set();
    states=[];
    for(const state of pending.sort(byCost)){
      const key=Math.round(state.x*8)+'/'+state.text.at(-1);
      if(seen.has(key))continue;
      seen.add(key);states.push(state);
      if(states.length>=6)break;
    }
  }
  if(!best||best.error>Math.min(1.35,b.max*.055))return null;
  const {x,y,ink,error,offsets,text,options}=best;
  const seen=new Set([text]),alternatives=[];
  for(const v of matches.sort((a,b)=>a.error-b.error)){
    if(v.error>=Math.min(error+.42,b.max*.055)||alternatives.length===5)break;
    if(seen.has(v.text))continue;
    seen.add(v.text);alternatives.push(v);
  }
  return {text,raw:text,options,offsets,alternatives,ink,error,x:x+b.x,y:b.y,dy:y,height:b.k*b.h,
    width:offsets.at(-1),k:b.k,step:m.step,font:m.font,size:m.size,opaque:best.opaque};
}

export async function solveMixed(b,opts,fonts){
  if(b.k>5||b.w*b.k>800||b.w*b.k<32)return null;
  const models=await align(b,opts,fonts);
  for(const group of models.slice(0,3)){
    const {font,size}=group.choices[0],bank=await atlas(opts.lang,font,size);
    for(const m of group.choices.slice(0,4)){
      if(due())await checkpoint();
      const result=await readLine(b,m,bank);
      if(result)return result;
    }
  }
  return null;
}
