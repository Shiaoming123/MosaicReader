import {locales} from './i18n.js';
import {sculpture} from './art.js';
import {exhibit} from './exhibit.js';
import {green,drawSample,imageFile,snapshot,viewer} from './image.js';
import {fontFamilies,variableWidth} from './fonts.js';
import {createReview} from './review.js';
import {nearTie} from './verify.js';

const $=id=>document.getElementById(id);
const all=q=>document.querySelectorAll(q);
const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const desired=navigator.language;
let locale=desired.startsWith('zh')?(/TW|HK|MO|Hant/.test(desired)?'zh-TW':'zh-CN'):desired.slice(0,2);
try{locale=localStorage.getItem('mr-language')||locale;}catch{}
if(!Object.hasOwn(locales,locale))locale='en';
const t=key=>locales[locale][key]||locales.en[key];
let toastTimer;
function toast(key){
  $('toast').textContent=t(key);$('toast').hidden=false;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>$('toast').hidden=true,3500);
}

let source,region,sample=false,block=6,customName='',fontJob=0,frequency=true;
let seq=0,active=0,openId=0,worker,failure,prepared=false,pending=false,started;
let rows=[],selected=null,edits=[],problem='',progress,elapsed=0,missed=0,choosing=false,script;
const alphabetic=lang=>lang==='latin'||variableWidth(lang);
const samples={
  zh:{text:'马赛克真的能遮住文字吗',font:'"Reader SC"',size:24},
  tw:{text:'這裡的風景真漂亮',font:'"Microsoft JhengHei","PingFang TC",sans-serif',size:22},
  ja:{text:'明日は何時に会いますか',font:'"Yu Gothic","Hiragino Sans",sans-serif',size:22},
  ko:{text:'내일 오후에 만나요',font:'"Malgun Gothic","Apple SD Gothic Neo",sans-serif',size:22},
  latin:{text:'See you at 10:30',font:'Consolas,"Courier New",monospace',size:22},
  proportional:{text:'Coffee at the café?',font:'Arial,sans-serif',size:22},
  cyrillic:{text:'Встреча в пять часов',font:'Arial,sans-serif',size:22},
  greek:{text:'Καλημέρα κόσμε!',font:'Arial,sans-serif',size:22}
};
function updateSample(){
  const lang=$('firstScript').value,example=samples[lang];
  const sizes=lang==='zh'?[4,6,8]:[3,4,5];
  if(!sizes.includes(block))block=sizes[1];
  all('[data-k]').forEach((button,i)=>{
    button.dataset.k=sizes[i];
    button.textContent=sizes[i]+' px';
    button.setAttribute('aria-pressed',String(sizes[i]===block));
  });
  $('clean').setAttribute('aria-label',t('synthetic')+' '+example.text);
  drawSample($('clean'),$('mosaic'),block,example);
}
function list(field,items,current){
  const input=$(field);
  input.replaceChildren();
  for(const [value,name] of items)input.add(new Option(name,value));
  input.value=current;
  if(input.selectedIndex<0)input.selectedIndex=0;
}
function controls(){
  const lang=$('script').value;
  const options=[['auto',t('auto')],...fontFamilies[lang].map(f=>[f,f])];
  if(customName)options.push(['local',t('tryLocal')]);
  options.push(['file',t('local')]);
  list('font',options,$('font').value);
  const range=(a,b)=>[['0',t('auto')],...Array.from({length:b-a+1},(_,i)=>[String(a+i),(a+i)+' px'])];
  list('size',alphabetic(lang)?range(18,24):range(15,26),$('size').value);
  list('block',range(3,lang==='latin'?6:variableWidth(lang)?5:8),$('block').value);
  $('prior').disabled=lang!=='zh';
  $('prior').checked=lang==='zh'&&frequency;
}
$('prior').onchange=()=>{frequency=$('prior').checked;};
function translate(){
  $('locale').value=document.documentElement.lang=locale;
  const scripts=[['zh','简体中文'],['tw','繁體中文 β'],['ja','日本語 β'],['ko','한국어 β'],
    ['proportional',t('proportional')+' β'],['latin',t('mono')+' β'],
    ['cyrillic',t('cyrillic')+' β'],['greek',t('greek')+' β']];
  for(const id of ['script','firstScript'])list(id,scripts,$(id).value||'zh');
  document.title='MosaicReader · '+t('titleA')+(locale==='en'?' ':'')+t('titleB');
  for(const el of all('[data-t]'))el.textContent=t(el.dataset.t);
  $('slider').setAttribute('aria-label',t('slide'));
  document.querySelector('.stepper').setAttribute('aria-label',t('block'));
  $('clean').setAttribute('aria-label',t('synthetic')+' '+samples[$('firstScript').value].text);
  controls();render();status();gallery.translate();
}
$('locale').onchange=()=>{
  locale=$('locale').value;
  try{localStorage.setItem('mr-language',locale);}catch{}
  translate();
};
$('script').onchange=()=>{
  $('firstScript').value=$('script').value;
  controls();$('font').value='auto';
};
$('font').onchange=()=>{
  if($('font').value==='file'){
    $('font').value=customName?'local':'auto';$('chooseFont').click();
  }
};
$('chooseFont').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';
  if(!file||!prepared||file.size>48*1024*1024){toast(prepared?'font':'loading');return;}
  const id=++seq;
  try{
    fontJob=id;$('run').disabled=true;
    const bytes=await file.arrayBuffer();
    if(fontJob!==id)return;
    worker.postMessage({type:'font',id,bytes},[bytes]);
  }catch{fontJob=0;toast('font');status();}
};

const view=viewer($('preview'),p=>{
  for(const [i,r] of rows.entries()){
    const dx=p.x-r.x;
    const j=r.offsets?r.offsets.findIndex((start,j)=>dx>=start&&dx<r.offsets[j+1]):Math.floor(dx/r.step);
    if(p.y>=r.y&&p.y<r.y+r.height&&j>=0&&j<r.chars.length){select(i,j,true);break;}
  }
},crop=>{if(allow()){region=crop;view.crop(crop);run();}});
function choose(on){
  choosing=on;view.toggle(on);$('crop').setAttribute('aria-pressed',String(on));status();
}
$('crop').onclick=()=>choose(!choosing);
$('uncrop').onclick=()=>{if(allow()){region=null;view.crop(null);run();}};
$('zoom').onclick=()=>view.fit();
$('plus').onclick=()=>view.zoom(1.4);
$('minus').onclick=()=>view.zoom(1/1.4);

const review=createReview(t,applyLine);
function dirty(){return rows.some(r=>r.chars.join('')!==r.reference.text);}
function allow(){return !dirty()||confirm(t('lost'));}
function hint(r,j){
  if(!r.hints?.[j])return null;
  // Hide stale advice after the user has edited this character or its context.
  return r.chars.slice(j-1,j+2).join('')===r.text.slice(j-1,j+2)?r.hints[j]:null;
}
function select(i,j,scroll=false){
  if(!rows[i])return;
  selected=[i,j];clearEdit();
  const r=rows[i];
  const node=$('result').children[i].children[j];
  $('result').querySelector('.selected')?.classList.remove('selected');
  node.classList.add('selected');
  if(scroll)node.scrollIntoView({block:'nearest',inline:'nearest'});
  const left=r.offsets?.[j]??j*r.step,right=r.offsets?.[j+1]??(j+1)*r.step;
  view.select({x:r.x+left,y:r.y,width:right-left,height:r.height});
  $('pos').textContent=(i+1)+' / '+(j+1);
  const suggestion=hint(r,j);
  const advice=$('suggestion');
  advice.hidden=!suggestion;
  advice.textContent=suggestion?t('suggest')+'  ·  '+r.chars[j-1]+suggestion+r.chars[j+1]+'  ↗':'';
  advice.onclick=suggestion?()=>replace(suggestion):null;
  const buttons=$('candidates');
  buttons.replaceChildren();
  const options=new Set([r.text[j],...r.options[j]]);
  for(const c of Array.from(options).slice(0,10)){
    const button=make('button',c===' '?'␣':c);
    if(c===' ')button.title=t('blank');
    button.onclick=()=>replace(c);
    button.classList.toggle('selected',r.chars[j]===c);
    buttons.append(button);
  }
}
function render(){
  const list=$('result');
  list.classList.toggle('latin',alphabetic(script));
  const scrollY=list.scrollTop;
  list.replaceChildren();$('rows').replaceChildren();
  $('proof').hidden=$('meta').hidden=!rows.length;
  $('candidates').replaceChildren();
  $('suggestion').textContent='';$('suggestion').onclick=null;clearEdit();
  $('copy').disabled=!rows.length;$('undo').disabled=!edits.length;
  review.show(rows);
  if(!rows.length){view.select(null);return;}

  rows.forEach((r,i)=>{
    const line=document.createElement('div');
    r.chars.forEach((c,j)=>{
      const b=make('button',c===' '?'\u00a0':c);
      if(c===' ')b.setAttribute('aria-label',t('blank'));
      b.classList.toggle('changed',c!==r.reference.text[j]);
      const suggestion=hint(r,j);
      if(suggestion){b.classList.add('hint');b.title=t('suggest')+' · '+suggestion;}
      b.onclick=()=>select(i,j);
      line.append(b);
    });
    list.append(line);
    const model=(r.font==='Reader Local'?t('tryLocal'):r.font)+' '+r.size+' px'+(r.renderer==='gdi'?' · GDI':'');
    $('rows').append(make('p',[
      (i+1)+'. '+model,r.k+' × '+r.k+' px',t('error')+' '+r.reference.error.toFixed(2),
      t('original')+' '+r.reference.text
    ].join('   ·   ')));
  });
  select(...(selected||[0,0]));
  list.scrollTop=scrollY;
}
function applyLine(i,row,choice){
  if(rows[i]!==row||row.chars.join('')!==row.reference.text||!row.alternatives.includes(choice))return;
  edits.push({i,previous:row,selection:selected});
  const chars=[...choice.text],offsets=choice.offsets||row.offsets;
  const options=choice.offsets?chars.map(c=>[c]):row.options;
  rows[i]={...row,...choice,chars,options,hints:[],offsets,width:offsets?.at(-1)??row.width};
  selected=[i,Math.max(0,chars.findIndex((c,j)=>c!==row.chars[j]))];
  render();status();
  $('result').children[i].children[selected[1]].focus();
}
function clearEdit(){
  $('edit').value='';
  clearEditError();
}
function clearEditError(){
  $('editError').hidden=true;
  $('edit').removeAttribute('aria-invalid');
}
$('edit').oninput=clearEditError;
function replace(c){
  if(!selected||!c)return;
  const [i,j]=selected,old=rows[i].chars[j];
  if(old===c)return;
  edits.push({i,j,old});rows[i].chars[j]=c;render();status();
}
$('change').onsubmit=e=>{
  e.preventDefault();
  const input=$('edit'),c=input.value.normalize('NFC');
  if([...c].length!==1||/[\u0000-\u001f\u007f-\u009f\ud800-\udfff]/u.test(c)){
    $('editError').hidden=false;
    input.setAttribute('aria-invalid','true');
    input.focus();input.select();
    return;
  }
  replace(c);
};
$('undo').onclick=()=>{
  const item=edits.pop();if(!item)return;
  const {i,j,old}=item;
  if(item.previous){rows[i]=item.previous;selected=item.selection;}
  else{rows[i].chars[j]=old;selected=[i,j];}
  render();status();
};
$('copy').onclick=async()=>{
  const value=rows.map(r=>r.chars.join('')).join('\n');
  try{await navigator.clipboard.writeText(value);toast('copied');}
  catch{
    const range=document.createRange();range.selectNodeContents($('result'));
    const selection=getSelection();selection.removeAllRanges();selection.addRange(range);toast('copyFail');
  }
};
function status(){
  $('busy').hidden=!pending;
  $('problem').hidden=!problem;$('problem').textContent=problem?t(problem):'';
  $('run').disabled=pending||!!fontJob||!!failure;
  for(const id of ['font','size','block','script'])$(id).disabled=pending||!!fontJob;
  $('prior').disabled=pending||$('script').value!=='zh';
  $('uncrop').hidden=!region;
  $('progress').textContent=progress?t('reading')+' '+progress.current+'/'+progress.total+' · '+progress.k+' px':t(prepared?'reading':'loading');
  const details=[];
  if(choosing)details.push(t('cropHint'));
  else if(rows.length){
    if(missed)details.push(t('missing')+' × '+missed);
    const ambiguous=rows.some(r=>r.text===r.reference.text&&r.chars.join('')===r.text&&
      r.alternatives?.some(v=>nearTie(v.error,r.error)));
    if(ambiguous)details.push(t('ambiguous'));
    else if(rows.some(r=>r.error>3.8))details.push(t('warning'));
    if(script!=='zh')details.push(t('beta'));
    const count=rows.length+' '+(locale==='en'&&rows.length===1?'line':t('lines'));
    details.push(count,elapsed+' ms',t(dirty()?'updated':'pick'));
    if($('result').querySelector('.hint'))details.push(t('suggestHelp'));
  }
  $('status').textContent=details.join(' · ');
  if(source)$('dimensions').textContent=(sample?t('sample')+' · ':'')+source.width+' × '+source.height;
}

function clearResults(){
  rows=[];selected=null;edits=[];problem='';progress=null;missed=0;
  $('meta').open=false;render();
}
function stop(){
  if(worker&&pending)worker.postMessage({type:'cancel',id:++seq});
  active=0;pending=false;progress=null;status();
}
function send(){
  if(!source||!pending||!prepared)return;
  const area=region||{x:0,y:0,width:source.width,height:source.height};
  const {width,height}=area;
  try{
    const values=green(source,area);
    worker.postMessage({type:'read',id:active,values,width,height,opts:activeOptions},[values.buffer]);
  }catch{pending=false;problem='image';status();}
}
let activeOptions;
function run(){
  stop();choose(false);clearResults();
  if(failure){problem=failure;status();return;}
  started=performance.now();pending=true;active=++seq;
  script=$('script').value;
  activeOptions={lang:script,font:$('font').value,size:+$('size').value,
    block:+$('block').value,prior:script==='zh'&&$('prior').checked};
  status();send();
}
$('run').onclick=()=>{if(allow())run();};
$('cancel').onclick=()=>{stop();problem='cancelled';status();};
function receive({data}){
  const {type,id}=data;
  if(type==='ready'){prepared=true;send();status();return;}
  if(id===0){unavailable('assets');return;}
  if(id===fontJob){
    fontJob=0;
    if(type==='loaded'){
      customName=t('tryLocal');controls();$('font').value='local';
    }else toast('font');
    status();return;
  }
  if(id!==active||!pending)return;
  if(type==='progress'){progress=data;status();return;}
  pending=false;elapsed=Math.round(performance.now()-started);
  if(type==='done'){
    rows=data.lines.map(r=>{
      const dx=region?.x||0,dy=region?.y||0;
      const alternatives=(r.alternatives||[]).map(v=>v.x===undefined?v:{...v,x:v.x+dx});
      const reference={...r,x:r.x+dx,y:r.y+dy,alternatives};
      return {...reference,reference,chars:[...r.text]};
    });
    missed=data.missed;render();
  }else if(data.code==='uncertain'&&variableWidth(script)){
    problem='layoutMismatch';
  }else problem=Object.hasOwn(locales.en,data.code)?data.code:'uncertain';
  status();
}
function unavailable(reason){
  failure=reason;pending=false;prepared=false;
  problem=reason;status();toast(reason);
}
async function boot(){
  if(!window.FontFace||!document.fonts){unavailable('support');return;}
  try{
    const background=window.Worker&&window.OffscreenCanvas;
    if(background){
      worker=new Worker(new URL('./reader.js',import.meta.url),{type:'module'});
      worker.onmessage=receive;
      worker.onerror=()=>unavailable('support');
    }else{
      const {createReader}=await import('./reader.js');
      worker=createReader(data=>receive({data}));
    }
    const load=async(name,signal)=>{
      const response=await fetch('assets/'+name,{signal});
      if(!response.ok)throw Error('assets');
      return response.arrayBuffer();
    };
    // An optional file must not stall the reader if the server stops
    // responding, including while the browser is reading the response body.
    const controller=new AbortController();
    const timeout=setTimeout(()=>controller.abort(),4000);
    const [vocabulary,face,calibration]=await Promise.all([
      load('vocab.bin'),load('reader.woff2'),
      load('gdi.bin',controller.signal).catch(()=>null).finally(()=>clearTimeout(timeout))
    ]);
    document.fonts.add(await new FontFace('Reader SC',face).load());
    worker.postMessage({id:0,type:'init',vocabulary,face:background?face:null,calibration},
      calibration?[vocabulary,face,calibration]:[vocabulary,face]);
    return true;
  }catch{unavailable('assets');}
}

function open(image,isSample,automatic=false){
  if(fontJob){toast('loading');return;}
  const wasSample=sample,fromHome=$('desk').hidden;
  stop();source=image;region=null;sample=isSample;
  $('intro').hidden=true;$('desk').hidden=false;
  if(automatic||isSample||fromHome||wasSample){
    $('script').value=automatic?'zh':$('firstScript').value;controls();
    $('font').value=isSample&&$('script').value==='zh'?'Reader SC':'auto';
    $('size').value=$('block').value='0';
  }
  view.open(image);
  window.scrollTo({top:0,behavior:'instant'});run();
}
async function accept(file){
  const id=++openId;
  try{
    const image=await imageFile(file);
    if(id===openId&&allow())open(image,false);
  }catch{if(id===openId)toast('image');}
}
function back(){
  if(!allow())return;
  openId++;stop();clearResults();review.reset();choose(false);source=null;region=null;
  view.open(null);$('desk').hidden=true;$('intro').hidden=false;
  updateSample();
  window.scrollTo({top:0,behavior:'instant'});
}
$('back').onclick=back;
document.querySelector('.brand').onclick=e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();back();}};
for(const el of all('.open'))el.onclick=()=>$('file').click();
$('file').onchange=e=>{
  if(e.target.files[0])accept(e.target.files[0]);
  e.target.value='';
};
document.addEventListener('paste',e=>{
  const file=[...e.clipboardData.files].find(f=>f.type.startsWith('image/'));
  if(file){e.preventDefault();accept(file);}
});
$('paste').onclick=async()=>{
  try{
    for(const item of await navigator.clipboard.read()){
      const type=item.types.find(x=>x.startsWith('image/'));
      if(type){accept(await item.getType(type));return;}
    }
    toast('noClipboard');
  }catch{toast('clipFail');}
};
document.addEventListener('dragover',e=>{
  if(!e.dataTransfer.types.includes('Files'))return;
  e.preventDefault();$('drop').hidden=false;
});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drop').hidden=true;});
document.addEventListener('drop',e=>{
  e.preventDefault();$('drop').hidden=true;
  if(e.dataTransfer.files[0])accept(e.dataTransfer.files[0]);
});
document.addEventListener('keydown',e=>{
  if($('modelDialog').open)return;
  if(e.key==='Escape'){
    if(choosing)choose(false);else if(pending)$('cancel').click();
  }
  if(e.target.matches('input,select,textarea'))return;
  if(selected&&$('result').contains(e.target)&&['ArrowLeft','ArrowRight'].includes(e.key)){
    e.preventDefault();
    const [i,j]=selected,newIndex=j+(e.key==='ArrowRight'?1:-1);
    if(newIndex>=0&&newIndex<rows[i].chars.length){
      select(i,newIndex,true);$('result').children[i].children[newIndex].focus();
    }
  }
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='z'&&edits.length){
    e.preventDefault();$('undo').click();
  }
});
window.addEventListener('beforeunload',e=>{if(dirty()){e.preventDefault();e.returnValue=true;}});

const gallery=exhibit(t,image=>{
  if(allow()){openId++;open(image,false,true);}
});
const sampleReady=boot().then(loaded=>{
  if(!loaded)return false;
  updateSample();gallery.ready();return true;
}).catch(()=>{toast('assets');return false;});
for(const btn of all('.demo'))btn.onclick=async()=>{
  const id=++openId;
  if(await sampleReady && id===openId && allow())open(snapshot($('mosaic')),true);
};
$('firstScript').onchange=async()=>{block=$('firstScript').value==='zh'?6:4;if(await sampleReady)updateSample();};
for(const btn of all('[data-k]'))btn.onclick=async()=>{
  block=+btn.dataset.k;
  if(await sampleReady)updateSample();
};
$('slider').oninput=e=>document.querySelector('.reveal').style.setProperty('--cut',e.target.value+'%');

translate();sculpture($('graphic'));
