const $=id=>document.getElementById(id);
const make=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});

// Never synthesize text from the glossary. Promote existing, image-checked readings only.
function ranked(choices,terms){
  const score=text=>terms.reduce((n,term)=>n+(text.includes(term)?term.length:0),0);
  return choices.map(choice=>({choice,hits:score(choice.text)}))
    .sort((a,b)=>b.hits-a.hits||a.choice.error-b.choice.error);
}

function readingText(original,next){
  const text=make('span','');
  text.className='readingText';
  let start=0,end=0;
  const common=Math.min(original.length,next.length);
  while(start<common&&original[start]===next[start])start++;
  while(end<common-start&&original.at(-1-end)===next.at(-1-end))end++;
  const to=next.length-end;
  text.append(next.slice(0,start),make('mark',next.slice(start,to)),next.slice(to));
  return text;
}

export function createReview(t,applyLine){
  const meta=location.hostname==='127.0.0.1'&&document.querySelector('meta[name="mr-model"]');
  const dialog=$('modelDialog');
  let active=null,results=[];
  function dismiss(){
    if(active)active.abort();
    active=null;
    if(dialog.open)dialog.close();
    $('modelChoices').replaceChildren();
    $('modelState').textContent='';
    $('modelSend').onclick=$('modelUse').onclick=null;
  }
  $('modelDismiss').onclick=dismiss;
  dialog.oncancel=e=>{e.preventDefault();dismiss();};

  function preview(index,row,choices){
    const current=new AbortController();
    active=current;
    $('modelAddress').textContent=meta.content+' · 127.0.0.1:'+meta.dataset.port+'/api/chat';
    const texts=[row.text,...choices.map(v=>v.text)];
    $('modelChoices').replaceChildren(...texts.map(value=>make('li',value)));
    $('modelUse').hidden=true;
    $('modelSend').disabled=$('modelSend').hidden=false;
    $('modelSend').onclick=async()=>{
      $('modelSend').disabled=true;
      $('modelState').textContent=t('modelWaiting');
      const timer=setTimeout(()=>current.abort(),20000);
      try{
        const response=await fetch('./__mr/rank',{
          method:'POST',mode:'same-origin',credentials:'omit',redirect:'error',cache:'no-store',
          headers:{'Content-Type':'application/json','X-MR-Token':meta.dataset.token},
          body:JSON.stringify({choices:texts}),signal:current.signal
        });
        if(!response.ok)throw Error('model');
        const reply=await response.json();
        if(active!==current)return;
        if(current.signal.aborted)throw Error('timeout');
        const pick=reply?.index;
        if(!Number.isInteger(pick)||pick<0||pick>=texts.length||Object.keys(reply).length!==1)throw Error('index');
        $('modelChoices').children[pick].classList.add('recommended');
        $('modelState').textContent=pick?t('modelPick')+' '+(pick+1):t('modelKeep');
        if(pick){
          $('modelUse').hidden=false;
          $('modelUse').onclick=()=>{dismiss();applyLine(index,row,choices[pick-1]);};
        }
      }catch{
        if(active===current)$('modelState').textContent=t('modelFailed');
      }finally{
        clearTimeout(timer);
        if(active===current)$('modelSend').hidden=true;
      }
    };
    dialog.showModal();
  }
  function paint(){
    const terms=[...new Set($('terms').value.split(/\r?\n/).map(v=>v.trim()).filter(Boolean))];
    const container=$('alternates');
    container.replaceChildren();
    let count=0,matched=0;
    for(const [i,row] of results.entries()){
      if(!row.alternatives?.length||row.text!==row.reference.text||
          row.chars.join('')!==row.reference.text)continue;
      const variants=ranked(row.alternatives,terms);
      count+=variants.length;
      const group=make('div',''),header=make('div','');
      header.className='readingHeader';
      header.append(make('strong',(i+1)+'. '+row.text));
      if(meta?.dataset?.token&&typeof dialog.showModal==='function'&&
          [row,...row.alternatives].every(v=>[...v.text].length<=96)){
        const button=make('button',t('localModel'));
        button.className='textBtn modelOpen';
        button.onclick=()=>preview(i,row,variants.map(v=>v.choice));
        header.append(button);
      }
      group.append(header);
      for(const {choice,hits} of variants){
        const button=make('button','');
        button.className='reading';
        button.append(readingText(row.text,choice.text));
        if(hits){matched++;button.append(make('small',t('termMatch')));}
        button.append(make('small',t('error')+' '+choice.error.toFixed(2)),make('span',t('apply')));
        button.onclick=()=>applyLine(i,row,choice);
        group.append(button);
      }
      container.append(group);
    }
    $('review').hidden=!count;
    $('termsState').textContent=terms.length?t('termMatch')+' '+matched+' / '+count:'';
    $('readingCount').textContent=count?' · '+t('otherReadings')+' ('+count+')':'';
  }
  $('terms').oninput=paint;
  return {
    show(rows){dismiss();results=rows;paint();},
    reset(){dismiss();results=[];$('terms').value='';$('termsPanel').open=false;paint();}
  };
}
