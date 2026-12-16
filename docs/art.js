// Orthographic block sculpture. The same seed and camera apply on every visit.
const gray=v=>{
  v=Math.max(0,Math.min(255,Math.round(v)));
  return 'rgb('+v+','+Math.min(255,v+1)+','+Math.max(0,v-1)+')';
};
function seeded(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function polygon(ctx,points,paint,edge,width=1){
  ctx.beginPath();
  for(const [x,y] of points)ctx.lineTo(x,y);
  ctx.closePath();
  if(paint){ctx.fillStyle=paint;ctx.fill();}
  if(edge){ctx.lineWidth=width;ctx.strokeStyle=edge;ctx.stroke();}
}
function block(ctx,x,y,scale,tone,wire){
  ctx.save();
  ctx.translate(x,y);ctx.scale(scale,scale);
  ctx.lineJoin='round';
  const a=[0,0],b=[59,14],c=[59,73],d=[0,59],e=[32,-26],f=[91,-12],g=[91,47];
  const top=[a,e,f,b],side=[b,f,g,c],front=[a,b,c,d];
  if(wire){
    for(const points of [top,side,front])polygon(ctx,points,null,'#858682a3',1.45/scale);
    ctx.restore();return;
  }
  function panel(points,p,q,lo,hi){
    const grad=ctx.createLinearGradient(...p,...q);
    grad.addColorStop(0,gray(lo));grad.addColorStop(1,gray(hi));
    polygon(ctx,points,grad,gray(tone*.60),1.15);
    ctx.beginPath();ctx.moveTo(...points[0]);ctx.lineTo(...points[1]);ctx.lineTo(...points[2]);
    ctx.strokeStyle='#ffffff52';ctx.lineWidth=1.4;ctx.stroke();
  }
  panel(side,b,g,tone*.57+2,tone*.39+6);
  panel(top,e,b,tone*.87+59,tone*.86+35);
  panel(front,a,c,tone+10,tone*.94-5);
  ctx.restore();
}
export function sculpture(canvas){
  const ctx=canvas.getContext('2d'),random=seeded(471),stack=[];
  for(let z=1;z>=0;z--)for(let x=0;x<13;x++)for(let y=10;y>=0;y--){
    const rise=Math.min(x,12-x)-2;
    if(rise>0 && (y<rise||y>=rise+4))continue;
    const distance=(x/12)**4;
    const loose=distance>.4 && random()<distance*.39;
    let dx=0,dy=0,size=.985;
    if(loose){dx=32+random()*97;dy=(random()-.53)*75;size=.52+random()*.44;}
    const shade=25+random()*38+x*1.4+distance*(random()*144+9);
    stack.push({x:168+x*61+z*33+dx,y:132+y*61+x*14-z*27+dy,size,
      tone:shade*(z?.88:1),wire:loose&&random()<.25,depth:loose?1.6+random():1-z*.55,order:x-y-z*14});
  }
  for(let i=0;i<54;i++){
    const x=913+random()*338,y=106+random()*786;
    if(x<1090&&y>240&&y<804)continue;
    stack.push({x,y,size:.12+random()**2*.61,tone:49+random()*173,
      wire:random()<.27,order:i%2?31:-34,depth:random()*3});
  }
  for(let i=0;i<9;i++){
    stack.push({x:67+random()*83,y:245+random()*456,size:.09+random()*.28,
      tone:136+random()*93,wire:i%3===0,order:36,depth:1+random()*1.5});
  }
  stack.sort((a,b)=>a.order-b.order);
  function render(dx,dy,spread){
    ctx.clearRect(0,0,1300,1100);
    function shadow(x,y,w,h,dark){
      ctx.save();ctx.translate(x,y);ctx.rotate(.16);ctx.scale(w,h);
      const g=ctx.createRadialGradient(0,0,0,0,0,1);
      g.addColorStop(0,'rgba(24,25,23,'+dark+')');g.addColorStop(1,'rgba(75,75,71,0)');
      ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
    }
    shadow(638,911,544,85,.12);shadow(296,833,201,54,.15);shadow(897,966,200,52,.14);
    for(const p of stack){
      const shift=spread*(.15+.85*p.x/1300)*p.depth;
      block(ctx,p.x+dx*p.depth+(p.x-526)*shift*.41,
        p.y+dy*p.depth+(p.y-504)*shift*.65,p.size*Math.max(.28,1-.36*shift),p.tone,p.wire);
    }
  }
  const figure=canvas.parentElement;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const coarse=matchMedia('(pointer: coarse)');
  let frame,visible=true,x=0,y=0,px=0,py=0,start=performance.now();
  function draw(now){
    frame=0;
    if(!visible||document.hidden||!figure.offsetWidth)return;
    if(reduced.matches){render(0,0,0);return;}
    const box=figure.getBoundingClientRect();
    const scroll=Math.max(0,Math.min(1,-box.top/Math.max(1,box.height)));
    if(scroll===1)return;
    const entrance=Math.max(0,1-(now-start)/900);
    px+=(x-px)*.23;py+=(y-py)*.23;
    render(px,py,entrance**3+scroll**2*.9);
    if(entrance||Math.abs(px-x)+Math.abs(py-y)>.25)schedule();
  }
  function schedule(){
    if(visible&&!frame&&!document.hidden)frame=requestAnimationFrame(draw);
  }
  render(0,0,0);
  if('IntersectionObserver' in window){
    new IntersectionObserver(items=>{visible=items[0].isIntersecting;if(visible)schedule();}).observe(figure);
  }
  figure.addEventListener('pointermove',ev=>{
    if(coarse.matches||reduced.matches)return;
    const r=figure.getBoundingClientRect();
    x=((ev.clientX-r.left)/r.width-.5)*18;y=((ev.clientY-r.top)/r.height-.5)*21;
    schedule();
  });
  figure.addEventListener('pointerleave',()=>{x=y=0;schedule();});
  window.addEventListener('scroll',()=>{if(!reduced.matches)schedule();},{passive:true});
  window.addEventListener('resize',schedule);
  document.addEventListener('visibilitychange',schedule);
  reduced.addEventListener('change',schedule);
  schedule();
}
