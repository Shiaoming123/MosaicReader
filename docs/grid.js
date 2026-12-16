// A flat mosaic has transitions aligned to one lattice on both axes.
// Only use pixel evidence; the user-provided file name and metadata are ignored.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const peak = hist => hist.indexOf(Math.max(...hist));

export function grid(p, width, height, forced = 0) {
  const sets = Array.from({length: 14}, (_, n) => [new Int32Array(n),new Int32Array(n)]);
  function axis(n, rows, stride, next, d) {
    for (let r=0; r<rows; r++) {
      let last=0;
      for (let j=1, q=r*next+stride; j<n; j++, q+=stride) {
        if (p[q]===p[q-stride]) continue;
        const len=j-last;
        if (last && len>=3 && len<sets.length) sets[len][d][j%len]++;
        last=j;
      }
    }
  }
  axis(width,height,1,width,0);
  axis(height,width,width,1,1);
  let best={k:0,score:0};
  for(let k=3;k<sets.length;k++){
    if(forced && k!==forced) continue;
    const [a,b]=sets[k], x=peak(a), y=peak(b);
    const score=Math.min(a[x],b[y]);
    const aligned=(a[x]+b[y])/(a.reduce((s,v)=>s+v,0)+b.reduce((s,v)=>s+v,0)||1);
    if(score>=Math.max(8,k*2) && (aligned>.40 || forced) && score*aligned>best.score)
      best={x,y,k,score:score*aligned};
  }
  return best;
}

function splitRuns(row) {
  const runs=[];
  let start=-1,last=-1,hits=0;
  for(let x=1;x<row.length;x++){
    if(row[x]<0 || row[x-1]<0 || Math.abs(row[x]-row[x-1])<2) continue;
    if(x-last>5 && start>=0){
      if(hits>=3) runs.push([start,last]);
      hits=0;start=-1;
    }
    if(start<0) start=x-1;
    hits++; last=x;
  }
  if(hits>=3) runs.push([start,last]);
  return runs;
}

export function bands(p,w,h,g,includeMarks=false) {
  const {x:ox,y:oy,k}=g;
  const cols=Math.floor((w-ox)/k), rows=Math.floor((h-oy)/k);
  if(cols<4||rows<2)return [];
  const cells=[],seeds=[];
  for(let r=0;r<rows;r++){
    const row=new Int16Array(cols).fill(-1);
    const y=oy+r*k, d=k>>1;
    for(let c=0;c<cols;c++){
      const x=ox+c*k, at=y*w+x, v=p[at+d*(w+1)], z=k-1;
      const same=+(v===p[at]) + (v===p[at+z]) + (v===p[at+z*w]) + (v===p[at+z*(w+1)]);
      if(same>=3 || (v===p[at+d*w] && v===p[at+d] && v===p[at+d+z*w] && v===p[at+d*w+z]))row[c]=v;
    }
    cells.push(row);
    for(const [l,u] of splitRuns(row)){
      let contrast=0;
      for(let c=l+1;c<=u;c++)if(row[c]>=0&&row[c-1]>=0)contrast=Math.max(contrast,Math.abs(row[c]-row[c-1]));
      if(contrast<10 || (contrast<20 && u-l<12))continue;
      // A space or a thin glyph can split a single row into several runs.
      // Merge every connected run, including branches already seen on this row.
      const run={first:r,last:r,l,u};
      for(let j=seeds.length-1;j>=0;j--){
        const s=seeds[j];
        if(s.last<r-1||s.l>run.u||s.u<run.l)continue;
        run.first=Math.min(run.first,s.first);
        run.l=Math.min(run.l,s.l);run.u=Math.max(run.u,s.u);
        seeds.splice(j,1);
      }
      if(seeds.length<1200)seeds.push(run);
    }
  }
  const out=[];
  for(let {first,last,l,u} of seeds){
    if(last<=first || (last-first)*k>48 || (u-l)*k<22)continue;
    // Estimate the local paper colour from the neighbouring strips, not the
    // whole image. A green chat bubble may occupy only a fraction of a screen.
    const votes=new Int32Array(256);
    for(let c=l;c<=u;c++){
      for(const offset of [-1,-2,1,2]){
        const y=offset<0?oy+first*k+offset*2:oy+(last+1)*k+offset*2-1;
        if(y>=0 && y<h)votes[p[y*w+ox+c*k+(k>>1)]]++;
      }
    }
    for(let r=first;r<=last;r++) for(let c=Math.max(0,l-2);c<=Math.min(u+2,cols-1);c++){
      if((c<=l || c>=u) && cells[r][c]>=0)votes[cells[r][c]]+=2;
    }
    let bg=peak(votes);
    if(votes[bg]<3)continue;
    const sign=bg>127?1:-1;
    const diff=(r,c)=>cells[r][c]<0 ? -1 : Math.max(0,sign*(bg-cells[r][c]));
    // A dot or descender can be the only ink in the row, too little to seed
    // another run. Keep it if it is adjacent to the text on the same grid.
    if(includeMarks){
      const attached=(r,edge)=>{
        if(r<0||r>=rows)return false;
        let marked=0,overlap=0;
        for(let c=l;c<=u;c++){
          if(diff(r,c)<4)continue;
          marked++;
          for(let j=Math.max(c-1,l);j<=Math.min(u,c+1);j++){
            if(diff(edge,j)>=4){overlap++;break;}
          }
        }
        return marked>0&&marked<=Math.max(2,Math.ceil((u-l+1)/3))&&overlap*2>=marked;
      };
      // A thin capital can have a one-block stem above the main run
      // and a second row of ink for the diacritic (for example, Ї).
      for(let i=0;i<2&&attached(first-1,first);i++)first--;
      if(attached(last+1,last))last++;
    }
    const colMax=c=>{let m=0;for(let r=first;r<=last;r++)m=Math.max(m,diff(r,c));return m;};
    while(l<=u && colMax(l)<(k>=7?11:5))l++;
    while(l<=u && colMax(u)<(k>=7?11:5))u--;
    const n=u-l+1,m=last-first+1;
    if(n*k<22||n*k>1400||m*k>42)continue;
    const values=new Int16Array(n*m);
    let valid=0,ink=0,max=0;
    for(let r=0;r<m;r++)for(let c=0;c<n;c++){
      const v=diff(r+first,c+l);
      if(v>=0)valid++;
      if(v>10)ink++;
      values[r*n+c]=v;
      max=Math.max(max,v);
    }
    if(valid<.84*values.length||ink<values.length*.22||max<24)continue;
    const band={x:ox+l*k,y:oy+first*k,w:n,h:m,k,bg,values,max,valid};
    if(includeMarks){
      // A visible blank row rules out strokes reaching beyond this band.
      // A cropped edge or an unrelated mark provides no such evidence.
      const clear=r=>{
        if(r<0||r>=rows)return false;
        for(let c=l;c<=u;c++)if(cells[r][c]<0||Math.abs(cells[r][c]-bg)>1)return false;
        return true;
      };
      band.clearAbove=clear(first-1);
      band.clearBelow=clear(last+1);
      const clearColumn=c=>{
        if(c<0||c>=cols)return false;
        for(let r=first;r<=last;r++)if(cells[r][c]<0||Math.abs(cells[r][c]-bg)>1)return false;
        return true;
      };
      band.clearLeft=clearColumn(l-1);
      band.clearRight=clearColumn(u+1);
    }
    out.push(band);
  }
  return out.sort((a,b)=>a.y-b.y||a.x-b.x);
}
