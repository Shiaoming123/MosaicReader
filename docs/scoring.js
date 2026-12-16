const clamp=(x,lo,hi)=>Math.max(lo,Math.min(x,hi));

// A character can share a column with the next one. Estimate the partial
// column for shortlisting, then score the actual sum in the sequence pass.
export function slice(b,bank,m,j){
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

export function bestMatches(s,bank,scale,limit){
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

export function shape(s,bank,id,scale){
  const {table,area}=bank,base=area*id,o=s.offsets;
  const p=new Float32Array(s.n);
  for(let z=0,t=0;z<s.n;z++,t+=4)
    p[z]=(((table[base+o[t]]-table[base+o[t+1]]-table[base+o[t+2]]+table[base+o[t+3]])&65535))*scale;
  return p;
}
