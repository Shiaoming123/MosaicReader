// This module presents experiments. It has no dependency on the recognition engine.
const byId=id=>document.getElementById(id);
const mark=(node,on)=>node.setAttribute('aria-pressed',String(on));

// A single, aligned glyph illustrates why a uniform mosaic retains information.
// The full reader also searches geometry and scores columns shared by neighbours.
function pixels(letter){
  const glyph=document.createElement('canvas');
  glyph.width=glyph.height=24;
  const ctx=glyph.getContext('2d');
  ctx.fillStyle='#eeefec';ctx.fillRect(0,0,24,24);
  ctx.font='24px "Reader SC"';ctx.fillStyle='#20211f';ctx.fillText(letter,0,22);
  const data=ctx.getImageData(0,0,24,24).data;
  const cells=[];
  for(let y=0;y<24;y+=6)for(let x=0;x<24;x+=6){
    let sum=0;
    for(let j=0;j<6;j++)for(let i=0;i<6;i++)sum+=data[4*((y+j)*24+x+i)+1];
    cells.push(Math.round(sum/36));
  }
  return cells;
}

function illustrate(letter){
  const ctx=byId('glyphs').getContext('2d');
  ctx.clearRect(0,0,1060,386);
  const current=pixels(letter),target=pixels('字');
  function cells(x,list){
    list.forEach((v,i)=>{
      ctx.fillStyle='rgb('+[v-1,v,v-3].join(',')+')';
      ctx.fillRect(x+i%4*66,60+Math.floor(i/4)*66,64,64);
    });
  }
  ctx.fillStyle='#f7f8f5';ctx.textAlign='center';ctx.font='243px "Reader SC"';
  ctx.fillText(letter,155,280);
  cells(399,current);cells(775,target);
  ctx.lineWidth=3;ctx.strokeStyle='#a5a6a1';ctx.beginPath();
  ctx.moveTo(310,192);ctx.lineTo(368,192);ctx.lineTo(349,173);ctx.moveTo(368,192);ctx.lineTo(349,211);
  ctx.stroke();ctx.fillStyle='#ced0cb';ctx.font='64px Inter,sans-serif';
  const delta=target.reduce((n,v,i)=>n+Math.abs(v-current[i]),0)/target.length;
  ctx.fillText(delta?'≈':'=',719,214);
  byId('difference').textContent=delta.toFixed(2)+' / 255';
}

const state=(row,name)=>row[name]===row.truth?'hit':row[name]?'miss':'empty';
const engines=['browser','windows'];
const num=i=>String(i+1).padStart(2,'0');
const make=(tag,value)=>Object.assign(document.createElement(tag),{textContent:value});

export function exhibit(t,replay){
  const glyphs=document.querySelectorAll('[data-glyph]');
  let selectedGlyph=glyphs[0],report,choice=5,selectedEngine='browser',ready=false;
  for(const button of glyphs)button.onclick=()=>{
    selectedGlyph=button;
    for(const item of glyphs)mark(item,item===button);
    if(ready)illustrate(button.dataset.glyph);
  };
  const name=engine=>engine==='browser'?t('browser'):'Windows';
  const selected=()=>report[choice];
  function updateRecord(){
    const row=selected();
    byId('spec').href='#case-'+num(choice);
    byId('spec').textContent=num(choice)+' / '+report.length+'  ·  '+row.font+'  '+row.size+' px  ·  '+row.block+' × '+row.block+' px';
    const record=byId('record');record.replaceChildren();
    for(const field of ['truth',...engines]){
      const title=make('dt',field==='truth'?t('truth'):name(field));
      const output=make('dd','');
      if(!row[field]){
        output.textContent=t('empty');output.className='noMatch';
      }else{
        output.lang='zh-CN';
        for(const [i,char] of [...row[field]].entries()){
          if(row.truth[i]===char)output.append(char);
          else output.append(make('mark',char));
        }
      }
      record.append(title,output);
    }
    for(const el of byId('metrics').querySelectorAll('button')){
      const current=Number(el.dataset.case)===choice;
      mark(el,current&&el.dataset.engine===selectedEngine);
      el.classList.toggle('linked',current);
      el.tabIndex=current?0:-1;
    }
  }
  function select(index,engine=selectedEngine){
    choice=(index+report.length)%report.length;selectedEngine=engine;
    const row=selected(),image=new Image();
    byId('replay').disabled=true;
    const canvas=byId('inputPicture'),ctx=canvas.getContext('2d',{willReadFrequently:true});
    ctx.clearRect(0,0,canvas.width,canvas.height);
    updateRecord();
    image.onload=()=>{
      if(row!==selected())return;
      // Centre the visible ink in the thumbnail. Pass the original image to replay.
      const clean=document.createElement('canvas');
      clean.width=image.width;clean.height=image.height;
      const data=clean.getContext('2d');data.drawImage(image,0,0);
      const frame=data.getImageData(0,0,image.width,image.height).data;
      let l=image.width,r=0,top=image.height,bottom=0;
      for(let i=0;i<frame.length;i+=4)if(frame[i+1]<243){
        const x=i/4%image.width,y=Math.floor(i/4/image.width);
        l=Math.min(l,x);r=Math.max(r,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      }
      const scale=Math.min((canvas.width-86)/(r-l+1),(canvas.height-54)/(bottom-top+1));
      ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.imageSmoothingEnabled=false;
      ctx.drawImage(image,(canvas.width-(l+r+1)*scale)/2,(canvas.height-(top+bottom+1)*scale)/2,
        image.width*scale,image.height*scale);
      byId('replay').onclick=()=>replay(clean);
      byId('replay').disabled=false;
    };
    image.src='data:image/png;base64,'+row.png;
  }
  function renderChart(){
    const metrics=byId('metrics');metrics.replaceChildren();
    for(const engine of engines){
      const group=make('div','');group.className='series';
      const count=report.filter(r=>state(r,engine)==='hit').length;
      const title=make('div',name(engine));title.className='total';
      title.append(make('b',count+' / '+report.length));group.append(title);
      for(let start=0;start<report.length;start+=8){
        const cases=report.slice(start,start+8);
        const line=make('div','');line.className='fontRow';
        line.append(make('span',cases[0].font));
        cases.forEach((row,j)=>{
          const i=start+j;
          const button=make('button','');
          button.dataset.case=String(i);button.dataset.engine=engine;
          button.className=state(row,engine);
          button.title=name(engine)+' · '+num(i)+' · '+row.font+' '+row.size+' px · '+t(button.className);
          button.setAttribute('aria-label',button.title);
          button.onclick=()=>select(i,engine);
          button.onkeydown=e=>{
            const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-8,ArrowDown:8}[e.key];
            if(!step)return;
            e.preventDefault();select(i+step,engine);
            metrics.querySelector('[aria-pressed=true]').focus();
          };
          line.append(button);
        });
        line.append(make('span',cases.filter(row=>state(row,engine)==='hit').length+'/'+cases.length));
        group.append(line);
      }
      metrics.append(group);
    }
    updateRecord();
  }
  byId('prevCase').onclick=()=>select(choice-1);
  byId('nextCase').onclick=()=>select(choice+1);
  function fromURL(){
    const match=/^#case-(\d{2})$/.exec(location.hash);
    if(!report||!match||+match[1]<1||+match[1]>report.length)return;
    select(Number(match[1])-1,'browser');
    byId('results').scrollIntoView({behavior:'instant'});
  }
  window.addEventListener('hashchange',fromURL);
  fetch('assets/results.json').then(r=>{
    if(!r.ok)throw Error('results');
    return r.json();
  }).then(data=>{
    report=data;renderChart();select(choice);
    document.querySelector('.findings').hidden=false;fromURL();
  }).catch(()=>{byId('noReport').hidden=false;});
  return {
    ready(){ready=true;illustrate(selectedGlyph.dataset.glyph);},
    translate(){
      document.querySelector('.glyphs').setAttribute('aria-label',t('choices'));
      byId('prevCase').setAttribute('aria-label',t('prevCase'));
      byId('nextCase').setAttribute('aria-label',t('nextCase'));
      if(report)renderChart();
    }
  };
}
