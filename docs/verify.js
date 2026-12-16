import {surface} from './platform.js';
import {cssFont} from './fonts.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Preserve the initial reading inside the same gap shown as ambiguous in the UI.
export const nearTie=(left,right)=>Math.abs(left-right)<.05;

function measure(b,ctx,x,y,opaque){
  const width=b.w*b.k,height=b.h*b.k,data=ctx.getImageData(8,16,width,height).data;
  let xy=0,xx=0,yy=0;
  for(let r=0;r<b.h;r++)for(let c=0;c<b.w;c++){
    const value=b.values[r*b.w+c];
    if(value<0)continue;
    let sum=0;
    for(let v=0;v<b.k;v++)for(let u=0;u<b.k;u++){
      const offset=((r*b.k+v)*width+c*b.k+u)*4;
      sum+=opaque?255-data[offset+1]:data[offset+3];
    }
    const p=sum/(255*b.k*b.k);
    xy+=p*value;xx+=p*p;yy+=value*value;
  }
  const ink=clamp(xy/Math.max(1e-9,xx),65,255);
  const sse=Math.max(0,yy-2*ink*xy+ink*ink*xx);
  return {error:Math.sqrt(sse/Math.max(1,b.valid)),ink,x,y,opaque};
}

export function verifyAt(b,m,text,opaque){
  const width=b.w*b.k+16,height=b.h*b.k+32;
  const ctx=surface(width,height).getContext('2d',{alpha:!opaque,willReadFrequently:true});
  if(opaque){
    ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle='#000';
    ctx.fontKerning='normal';
  }
  ctx.font=cssFont(m.font,m.size);
  ctx.fillText(text,m.x+8,m.y+m.size+16);
  return measure(b,ctx,m.x,m.y,opaque);
}

// Check a whole line, including shaping, kerning and ligatures. A browser can
// rasterize CSS text on an opaque surface differently from a transparent canvas.
// Retry near matches once at the best position, with the same ink fit and mask.
export function verify(b,m,text){
  const width=b.w*b.k+16,height=b.h*b.k+32,font=cssFont(m.font,m.size);
  const opaque=Boolean(m.opaque);
  const ctx=surface(width,height).getContext('2d',{alpha:!opaque,willReadFrequently:true});
  ctx.font=font;
  if(opaque)ctx.fontKerning='normal';
  let best=null;
  for(const dx of [-.5,0,.5])for(const dy of [-1,0,1]){
    const x=m.x+dx,y=m.y+dy;
    if(opaque){
      ctx.fillStyle='#fff';ctx.fillRect(0,0,width,height);ctx.fillStyle='#000';
    }else ctx.clearRect(0,0,width,height);
    ctx.fillText(text,x+8,y+m.size+16);
    const fit=measure(b,ctx,x,y,opaque);
    if(!best||fit.error<best.error)best=fit;
  }
  if(!opaque&&best.error>=.8&&best.error<=4){
    const fit=verifyAt(b,{...m,x:best.x,y:best.y},text,true);
    if(fit.error<best.error)best=fit;
  }
  return best;
}
