// A crop can start inside a block. Detect the original lattice on both axes.
import assert from 'node:assert/strict';
import {grid,bands} from '../docs/grid.js';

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

// The two dots of a narrow initial can sit two rows above the main run.
// A crop that ends at the stroke is not evidence of an empty neighbouring cell.
const k=4,cols=16,rows=9;
const cells=Array.from({length:rows},()=>Array(cols).fill(245));
cells[2].splice(2,3,218,192,218);
cells[3][3]=132;
for(let r=4;r<=6;r++)cells[r].splice(3,10,132,170,201,144,180,216,200,156,133,145);
function band(left,right,marks){
  const w=(right-left)*k,h=rows*k;
  const pixels=Uint8Array.from({length:w*h},(_,i)=>cells[Math.floor(i/w/k)][left+Math.floor(i%w/k)]);
  return bands(pixels,w,h,{k,x:0,y:0},marks)[0];
}
const dotted=band(0,cols,true);
assert.deepEqual([dotted.x,dotted.y,dotted.clearLeft,dotted.clearRight],[2*k,2*k,true,true]);
assert.equal(band(0,cols,false).y,4*k);
const cropped=band(2,13,true);
assert.deepEqual([cropped.clearLeft,cropped.clearRight],[false,false]);
