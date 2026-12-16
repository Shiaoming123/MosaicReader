import {due,checkpoint} from './platform.js';
import {solveLatin} from './latin.js';
import {atlas, available, pair} from './fonts.js';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));
const byCost=(a,b)=>a.cost-b.cost;
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));

// A character can share a column with the next one. Estimate the partial
// column for shortlisting, then score the actual sum in the sequence pass.
function slice(b,bank,m,j){
  const {k,w,h,values}=b,{S,height}=bank;
  const x=m.x+Math.round(j*m.step);
  const start=Math.max(0,Math.floor(x/k)),end=Math.min(w-1,Math.floor((x+bank.w-1)/k));
  const n=(end-start+1)*h;
  const offsets=new Int32Array(n*4);
  const target=new Float32Array(n),weight=new Float32Array(n);
  const cols=new Int32Array(n);
  let norm=0;
  for(let z=0;z<n;z++){
    const r=z%h,c=start+Math.floor(z/h);
    const left=Math.max(0,c*k-x),right=Math.min(bank.w,(c+1)*k-x);
    const top=clamp(r*k-m.y,0,height)*S,bottom=clamp((r+1)*k-m.y,0,height)*S;
    offsets[z*4]=bottom+right;offsets[z*4+1]=top+right;
    offsets[z*4+2]=bottom+left;offsets[z*4+3]=top+left;
    const width=(!j&&c===start)||(j===m.count-1&&c===end)?k:right-left;
    cols[z]=r*w+c;
    const value=values[cols[z]];
    target[z]=value*width/k;
    weight[z]=value<0?0:width===k?1:.22;
    norm+=weight[z];
  }
  return {start,end,n,offsets,cols,target,weight,norm};
}

function bestMatches(s,bank,scale,limit){
  const {table,n,area,valid}=bank;
  const {offsets:o,weight,target}=s;
  const ids=new Uint16Array(limit+1),scores=new Float64Array(limit+1);
  let used=0,cap=Infinity;
  for(let i=0,base=0;i<n;i++,base+=area){
    if(!valid[i])continue;
    let cost=0;
    for(let z=0,t=0;z<s.n;z++,t+=4){
      const value=((table[base+o[t]]-table[base+o[t+1]]-table[base+o[t+2]]+table[base+o[t+3]])&65535);
      const delta=value*scale-target[z];
      cost+=delta*delta*weight[z];
      if(cost>=cap)break;
    }
    if(cost>=cap)continue;
    let q=used;
    while(q>0&&scores[q-1]>cost){scores[q]=scores[q-1];ids[q]=ids[q-1];q--;}
    scores[q]=cost;ids[q]=i;
    if(used<limit)used++;
    if(used===limit)cap=scores[limit-1];
  }
  return {ids,scores,used};
}

function shape(s,bank,id,scale){
  const {table,area}=bank,base=area*id,o=s.offsets;
  const p=new Float32Array(s.n);
  for(let z=0,t=0;z<s.n;z++,t+=4)
    p[z]=(((table[base+o[t]]-table[base+o[t+1]]-table[base+o[t+2]]+table[base+o[t+3]])&65535))*scale;
  return p;
}

function probeModel(b,m,bank,samples){
  const scale=m.ink/(255*b.k*b.k);
  let sum=0;
  for(let i=0;i<samples;i++){
    const j=Math.round(i*(m.count-1)/(samples-1));
    const s=slice(b,bank,m,j);
    if(s.norm<1)return Infinity;
    const best=bestMatches(s,bank,scale,1);
    sum+=Math.sqrt(best.scores[0]/s.norm);
  }
  return sum/samples;
}

async function guesses(b,opts,font,size,previous){
  const {lang}=opts,{w,h,k}=b;
  const bank=await atlas(lang,font,size,true);
  const step=bank.step,all=[];
  const span=w*k;
  const widths=lang==='latin'?[step,Math.round(step)]:[size];
  if(lang!=='latin' && (size%2 || opts.spacing))widths.push(size+1);
  const low=Math.max(0,Math.min(213,Math.round(b.max*2.35)));
  const ink=b.max<53?Math.max(low,84):214;
  for(const advance of new Set(widths)){
    if(advance<k*1.55)continue;
    const least=Math.max(2,Math.floor((span-2*k-3)/advance));
    const most=Math.min(96,Math.floor((span+(lang==='latin'?5:4))/advance));
    for(let count=least;count<=most;count++){
      if(due())await checkpoint();
      const gap=span-Math.round((count-1)*advance)-bank.w;
      const left=Math.max(-3,gap-k-2),right=Math.min(k,gap+3);
      // A short ink band can end a pixel above the baseline after rasterization.
      const minY=Math.floor(-size*.36),maxY=h*k-size+Math.ceil(size*(lang==='latin'?.24:.10))+1;
      for(let x=left;x<=right;x++)for(let y=minY;y<=maxY;y++){
        const m={font,size,count,x,y,step:advance,ink};
        m.cost=probeModel(b,m,bank,Math.min(count,4));
        if(previous && previous.font===font && previous.size===size && previous.step===advance)m.cost*=.91;
        all.push(m);
      }
    }
  }
  // Four positions keep the initial geometry sweep cheap. Compare more
  // positions only on the short list so a few rare glyphs cannot dominate it.
  const finalists=all.sort(byCost).slice(0,6);
  for(const m of finalists){
    if(m.count<=4)continue;
    m.cost=probeModel(b,m,bank,Math.min(m.count,12));
    if(previous && previous.font===font && previous.size===size && previous.step===m.step)m.cost*=.91;
  }
  return finalists.sort(byCost);
}

async function decode(b,m,bank,lang,linguistic){
  const {k,w,h,values}=b;
  const slices=Array.from({length:m.count},(_,j)=>slice(b,bank,m,j));
  const path=Array(m.count),pred=new Float32Array(values.length);
  const options=[],raw=[],idsBySlot=[],chosen=[];
  let ink=m.ink,error=Infinity;
  for(let pass=0;pass<2;pass++){
    const scale=ink/(255*k*k);
    let last=null;
    for(let j=0;j<m.count;j++){
      if(due())await checkpoint();
      const s=slices[j];
      const overlaps=j>0 && s.start===slices[j-1].end;
      const {ids,used}=bestMatches(s,bank,scale,lang==='latin'?24:54);
      if(!used)return null;
      const current=[];
      for(let q=0;q<used;q++){
        const id=ids[q],pixels=shape(s,bank,id,scale);
        let cost=linguistic?-1.5*bank.weights[id]:0;
        for(let z=0;z<s.n;z++){
          const t=values[s.cols[z]];
          if(t>=0)cost+=(pixels[z]-t)**2;
        }
        let prev=null;
        if(last){
          let best=Infinity;
          for(const a of last){
            let trial=a.cost;
            if(overlaps)for(let r=0;r<h;r++){
              const t=values[r*w+s.start];
              if(t>=0)trial+=2*a.pixels[a.pixels.length-h+r]*pixels[r]-t*t;
            }
            if(linguistic)trial-=(k>=6?11:5)*pair(bank.codes[a.id],bank.codes[id]);
            if(trial<best){best=trial;prev=a;}
          }
          cost+=best;
        }
        current.push({id,pixels,cost,prev});
      }
      if(pass){
        raw[j]=bank.chars[ids[0]];
        idsBySlot[j]=ids.slice(0,Math.min(used,10));
        options[j]=Array.from(idsBySlot[j],v=>bank.chars[v]);
      }
      last=current;
    }
    pred.fill(0);
    let node=last.reduce((a,b)=>a.cost<=b.cost?a:b);
    for(let j=m.count-1;j>=0;j--){
      path[j]=bank.chars[node.id];
      chosen[j]=node;
      const s=slices[j];
      for(let z=0;z<s.n;z++)pred[s.cols[z]]+=node.pixels[z];
      node=node.prev;
    }
    let xy=0,xx=0,err=0;
    for(let i=0;i<pred.length;i++){
      if(values[i]<0)continue;
      xy+=pred[i]*values[i];xx+=pred[i]**2;err+=(pred[i]-values[i])**2;
    }
    if(!pass)ink=clamp(ink*xy/Math.max(1,xx),65,255);
    error=Math.sqrt(err/b.valid);
  }
  // A suggestion is never applied to the decoded line. Both neighbours must
  // support it and its simulated blocks must remain close to the observation.
  const hints=[];
  if(linguistic && lang==='zh' && error>1.25 && error<4.5){
    const scale=ink/(255*k*k);
    for(let j=1;j<m.count-1;j++){
      const left=bank.codes[chosen[j-1].id],right=bank.codes[chosen[j+1].id];
      const now=bank.codes[chosen[j].id];
      if(pair(left,now)||pair(now,right))continue;
      let best=8;
      for(const id of idsBySlot[j]){
        const c=bank.codes[id],a=pair(left,c),bnext=pair(c,right);
        if(!a||!bnext||a+bnext<=best)continue;
        const s=slices[j],pixels=shape(s,bank,id,scale);
        let delta=0;
        for(let z=0;z<s.n;z++){
          const index=s.cols[z];
          if(values[index]<0)continue;
          const diff=pred[index]-values[index];
          delta+=(diff+pixels[z]-chosen[j].pixels[z])**2-diff**2;
        }
        if(delta>Math.min(220,15*s.n))continue;
        best=a+bnext;hints[j]=bank.chars[id];
      }
    }
  }
  return {hints,x:b.x+m.x,y:b.y,width:bank.w,height:h*k,k,step:m.step,dy:m.y,font:m.font,
    size:m.size,text:path.join(''),raw:raw.join(''),options,error,ink};
}

async function refine(b,models,opts,best=null){
  const {lang}=opts,{font,size}=models[0];
  const bank=await atlas(lang,font,size);
  let local=null,seed;
  for(const m of models){
    const v=await decode(b,m,bank,lang,opts.prior);
    if(v&&(!local||v.error<local.error)){local=v;seed=m;}
    if(local&&local.error<.72)break;
  }
  // With few samples per glyph, a one-pixel horizontal shift can drop
  // the correct alignment out of the rough shortlist. Check adjacent offsets
  // with the full alphabet before trying fractional positions.
  if(local&&b.k>=6&&local.error>2.2&&(!best||local.error<best.error+1.5)){
    const origin=seed;
    for(const d of [-1,1]){
      const m={...origin,x:origin.x+d};
      if(models.some(a=>a.x===m.x&&a.y===m.y&&a.count===m.count&&a.step===m.step))continue;
      const v=await decode(b,m,bank,lang,opts.prior);
      if(v&&v.error<local.error){local=v;seed=m;}
      if(local.error<.72)break;
    }
  }
  if(local&&local.error>1.2&&local.error<6.2 && (!best||local.error<best.error+1.2)){
    const mid=await atlas(lang,font,size,false,.5);
    for(const x of [seed.x,seed.x-1]){
      const v=await decode(b,{...seed,x},mid,lang,opts.prior);
      if(v&&v.error<local.error)local=v;
    }
  }
  return local&&(!best||local.error<best.error)?local:best;
}

export async function solve(b,opts,previous){
  if(opts.lang==='latin')return solveLatin(b,opts,previous);
  const {lang,size,font}=opts;
  const fonts=available(lang,font);
  if(!fonts.length)throw Error('font');
  const all=[];
  if(previous && previous.k===b.k){
    if(Math.abs(b.w*b.k-previous.step*Math.round(b.w*b.k/previous.step))<=b.k+1){
      const count=Math.round(b.w*b.k/previous.step);
      if(count>=2 && count<=96){
        const direct=[];
        const x0=previous.x-b.x;
        if(Math.abs(x0)<b.k && previous.height===b.h*b.k){
          for(const y of [previous.dy,previous.dy+1,previous.dy-1]){
            direct.push({font:previous.font,size:previous.size,count,x:x0,y,step:previous.step,ink:previous.ink});
          }
          const v=await refine(b,direct,opts);
          if(v&&v.error<3.7)return v;
        }
      }
    }
    const same=await guesses(b,opts,previous.font,previous.size,previous);
    if(same.length){
      const trial=await refine(b,same.slice(0,4),opts);
      if(trial&&trial.error<3.5)return trial;
    }
  }
  for(const name of fonts){
    for(let n=size||15;n<=(size||26);n++){
      if(n<b.k*2 || n>b.h*b.k+(lang==='latin'?9:4) || n<(b.h-2)*b.k-2)continue;
      if(lang!=='latin' && ![n,n+1].some(d=>{
        const span=b.w*b.k;
        return Math.ceil((span-2*b.k-4)/d)<=Math.floor((span+5)/d);
      }))continue;
      all.push(...await guesses(b,opts,name,n,previous));
    }
  }
  all.sort(byCost);
  // Evaluate a diverse first pass to avoid filling the beam with a single font.
  let best=null;
  const groups=new Map();
  for(const m of all.slice(0,lang==='latin'?22:16)){
    const key=m.font+m.size;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(m);
  }
  let tries=0;
  for(const models of groups.values()){
    best=await refine(b,models,opts,best);
    if(best && (best.error<1.6 || (best.error<3.35 && models[0].cost<8)))return best;
    if(++tries>=4)break;
    await tick();
  }
  return best && best.error<Math.min(6,b.max*.12)?best:null;
}
