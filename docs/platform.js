// Glyph drawing can run in a module worker or on the page in older browsers.
// A single queue processes a job at a time in either environment.
const main=typeof document!=='undefined';
export const faces=main?document.fonts:self.fonts;
export function surface(width,height){
  if(typeof OffscreenCanvas!=='undefined')return new OffscreenCanvas(width,height);
  return Object.assign(document.createElement('canvas'),{width,height});
}
let current=()=>true;
let until=0;
export function track(check){
  current=check;
  until=performance.now()+(main?14:60);
}
export function due(){return performance.now()>until;}
export async function checkpoint(){
  await new Promise(resolve=>setTimeout(resolve,0));
  if(!current())throw Error('cancel');
  until=performance.now()+(main?14:60);
}
