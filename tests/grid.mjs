// A crop can start inside a block. Detect the original lattice on both axes.
import assert from 'node:assert/strict';
import {grid} from '../docs/grid.js';

const width=96, height=72;
for(const k of [3,4,5,6,7,8]){
  const pixels=Uint8Array.from({length:width*height},(_,i)=>{
    const x=i%width, y=Math.floor(i/width);
    return (Math.floor((x+1)/k)+Math.floor((y+2)/k))%2*255;
  });
  const result=grid(pixels,width,height);
  assert.deepEqual([result.k,result.x,result.y],[k,k-1,k-2]);
}
assert.equal(grid(new Uint8Array(width*height),width,height).k,0);
