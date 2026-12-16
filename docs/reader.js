import {grid,bands} from './grid.js';
import {solve} from './matcher.js';
import {loadAssets,customFace,variableWidth} from './fonts.js';
import {track,checkpoint} from './platform.js';
import {loadGdi} from './gdi.js';

export function createReader(reply){
  let latest=0,queue=Promise.resolve();
  async function process(data){
    const {id,type}=data;
    const post=(kind,body={})=>reply({id,type:kind,...body});
    try{
      if(type==='init'){
        loadGdi(data.calibration);
        await loadAssets(data.vocabulary,data.face);post('ready');return;
      }
      if(type==='font'){
        try{await customFace(data.bytes);}catch{throw Error('font');}
        post('loaded');return;
      }
      if(id!==latest)return;
      track(()=>id===latest);
      const {values,width,height,opts}=data;
      const lattice=grid(values,width,height,opts.block);
      if(!lattice.k)throw Error('grid');
      if(lattice.k>8)throw Error('coarse');
      await checkpoint();
      const regions=bands(values,width,height,lattice,variableWidth(opts.lang));
      if(!regions.length)throw Error('uncertain');
      if(regions.length>12)throw Error('long');
      const lines=[];
      for(let i=0;i<regions.length;i++){
        if(id!==latest)return;
        post('progress',{current:i+1,total:regions.length,k:lattice.k});
        const result=await solve(regions[i],opts,lines.at(-1));
        if(result)lines.push(result);
      }
      if(id!==latest)return;
      if(!lines.length)throw Error('uncertain');
      post('done',{lines,missed:regions.length-lines.length});
    }catch(err){
      if(err.message!=='cancel')post('error',{code:type==='init'?'assets':err.message});
    }
  }
  return {postMessage(data){
    if(data.type==='cancel'){latest=data.id;return;}
    if(data.type==='read')latest=data.id;
    queue=queue.then(()=>process(data));
  }};
}
if(typeof document==='undefined'){
  const reader=createReader(data=>self.postMessage(data));
  self.onmessage=({data})=>reader.postMessage(data);
}
