// Keep original image coordinates through zooming, cropping and letter selection.
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const makeCanvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});

export function drawSample(clean,mosaic,k,{text,font,size}){
  const w=Math.ceil(336/k)*k,h=Math.ceil(72/k)*k;
  clean.width=mosaic.width=w;clean.height=mosaic.height=h;
  const ctx=clean.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#eeefec';ctx.fillRect(0,0,w,h);ctx.fillStyle='#20211f';
  ctx.font=size+'px '+font;
  ctx.fillText(text,Math.round((w-ctx.measureText(text).width)/2),Math.round(h/2+size*.42));
  const frame=ctx.getImageData(0,0,w,h),d=frame.data;
  for(let y=0;y<h;y+=k)for(let x=0;x<w;x+=k){
    let sum=0;
    for(let j=0;j<k;j++)for(let i=0;i<k;i++)sum+=d[4*((y+j)*w+x+i)+1];
    const avg=Math.round(sum/(k*k));
    for(let j=0;j<k;j++)for(let i=0;i<k;i++){
      const p=4*((y+j)*w+x+i);
      d[p]=avg-1;d[p+1]=avg;d[p+2]=avg-3;
    }
  }
  mosaic.getContext('2d').putImageData(frame,0,0);
}

export function snapshot(source){
  const out=makeCanvas(source.width,source.height);
  const ctx=out.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='white';ctx.fillRect(0,0,out.width,out.height);
  ctx.drawImage(source,0,0);return out;
}

export async function imageFile(file){
  if(!file || file.size>32*1024*1024)throw Error('image');
  const head=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const starts=(...bytes)=>bytes.every((v,i)=>head[i]===v);
  if(!starts(137,80,78,71,13,10,26,10)&&!starts(255,216,255)&&!starts(66,77)&&
    !(starts(82,73,70,70)&&String.fromCharCode(...head.slice(8))==='WEBP'))throw Error('image');
  const image=new Image(),url=URL.createObjectURL(file);
  try{
    image.src=url;
    await image.decode();
    if(!image.width || !image.height || image.width*image.height>16000000||
      Math.max(image.width,image.height)>16384)throw Error('image');
    return snapshot(image);
  }finally{URL.revokeObjectURL(url);}
}

export function green(source,region){
  const {x,y,width,height}=region;
  const rgba=source.getContext('2d').getImageData(x,y,width,height).data;
  const result=new Uint8Array(width*height);
  for(let i=0;i<result.length;i++)result[i]=rgba[4*i+1];
  return result;
}

export function viewer(canvas,onSelect,onCrop){
  const ctx=canvas.getContext('2d');
  let source,area,selection,start,end,selecting=false;
  let w=0,h=0,x=0,y=0,scale=1,fitScale=1;
  function coords(ev){
    const box=canvas.getBoundingClientRect();
    return {x:ev.clientX-box.left,y:ev.clientY-box.top};
  }
  function project(p){
    return {x:clamp(Math.round((p.x-x)/scale),0,source.width),y:clamp(Math.round((p.y-y)/scale),0,source.height)};
  }
  function rectangle(){
    const a=project(start),b=project(end);
    return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x),height:Math.abs(a.y-b.y)};
  }
  function paint(){
    if(!source||!w||!h)return;
    x=clamp(x,16-source.width*scale,w-16);y=clamp(y,16-source.height*scale,h-16);
    ctx.clearRect(0,0,w,h);ctx.imageSmoothingEnabled=scale<1;
    ctx.drawImage(source,x,y,source.width*scale,source.height*scale);
    const crop=selecting&&start&&end?rectangle():area;
    if(crop){
      const left=x+crop.x*scale,top=y+crop.y*scale,bw=crop.width*scale,bh=crop.height*scale;
      ctx.save();ctx.beginPath();ctx.rect(0,0,w,h);ctx.rect(left,top,bw,bh);
      ctx.fillStyle='#20211f44';ctx.fill('evenodd');
      ctx.strokeStyle='#20211f';ctx.setLineDash([5,4]);ctx.strokeRect(left,top,bw,bh);ctx.restore();
    }
    if(selection&&!selecting){
      const r=selection;
      ctx.strokeStyle='#20211f';ctx.lineWidth=1.7;
      ctx.strokeRect(x+r.x*scale-1,y+r.y*scale-1,r.width*scale+2,r.height*scale+2);
      ctx.lineWidth=1;
    }
  }
  function fit(){
    if(!source||!w||!h)return;
    fitScale=scale=Math.min((w-24)/source.width,(h-24)/source.height,4);
    x=(w-source.width*scale)/2;y=(h-source.height*scale)/2;paint();
  }
  function resize(force=false){
    const rect=canvas.getBoundingClientRect(),r=Math.min(devicePixelRatio||1,3);
    if(!force&&w===rect.width&&h===rect.height&&canvas.width===Math.ceil(w*r)&&canvas.height===Math.ceil(h*r))return;
    w=rect.width;h=rect.height;
    canvas.width=Math.ceil(w*r);canvas.height=Math.ceil(h*r);
    ctx.setTransform(r,0,0,r,0,0);fit();
  }
  function zoom(delta,u,v){
    if(!source)return;
    // Toolbar zoom follows the selected glyph. Wheel zoom follows the pointer.
    const old=scale;scale=clamp(old*delta,fitScale*.65,24);
    if(u===undefined&&selection){
      x=w/2-(selection.x+selection.width/2)*scale;
      y=h/2-(selection.y+selection.height/2)*scale;
    }else{
      u??=w/2;v??=h/2;
      x=u-(u-x)*scale/old;y=v-(v-y)*scale/old;
    }
    paint();
  }
  canvas.addEventListener('wheel',e=>{
    if(!source||e.ctrlKey||e.metaKey||selecting)return;
    e.preventDefault();const p=coords(e);
    zoom(Math.exp(-clamp(e.deltaY,-120,120)*.002),p.x,p.y);
  },{passive:false});
  canvas.onpointerdown=e=>{
    if(!source||!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);start=end=coords(e);
  };
  canvas.onpointermove=e=>{
    if(!start||!e.isPrimary)return;
    const p=coords(e);
    if(!selecting){x+=p.x-end.x;y+=p.y-end.y;}
    end=p;paint();
  };
  canvas.onpointerup=e=>{
    if(!start||!e.isPrimary)return;
    end=coords(e);
    const crop=selecting?rectangle():null,clicked=Math.hypot(start.x-end.x,start.y-end.y)<5;
    const point=project(end);start=end=null;
    if(crop && crop.width>=20 && crop.height>=8)onCrop(crop);
    else if(!selecting&&clicked)onSelect(point);
    paint();
  };
  canvas.onpointercancel=()=>{start=end=null;paint();};
  new ResizeObserver(()=>resize()).observe(canvas);
  return {fit,zoom,
    open(image){source=image;start=end=selection=area=null;resize(true);},
    select(rect){
      selection=rect;
      if(rect&&source){
        const px=(rect.x+rect.width/2)*scale,py=(rect.y+rect.height/2)*scale;
        if(x+px<0||x+px>w)x=w/2-px;
        if(y+py<0||y+py>h)y=h/2-py;
      }
      paint();
    },
    crop(rect){area=rect;paint();},
    toggle(enabled){selecting=enabled;canvas.classList.toggle('select',enabled);start=end=null;paint();}
  };
}
