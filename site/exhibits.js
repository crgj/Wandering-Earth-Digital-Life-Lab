import {onLanguageChange,t} from './locale.js';
import {collectProgress} from './feedback.js';
// Keep the experiment log for this page only. Reloading creates a fresh set.
import {entries} from './experiments.js';
export {entries};
export function discoveries(){
  const known=new Set(entries.map(e=>e.id)),found=new Set();
  return {
    get count(){return found.size},
    has:id=>found.has(id),
    record(id){
      if(!known.has(id)||found.has(id))return false;
      found.add(id);
      return true;
    }
  };
}

function experimentNotes(entry,open){
  const el=(tag,text)=>{
    const node=document.createElement(tag);
    node.textContent=text;
    return node;
  };
  const notes=document.createElement('details');
  notes.open=open;
  const summary=el('summary',entry.topic);
  const byline=el('h4',entry.date+'　·　'+entry.scientist);
  const formula=document.createElement('figure');
  const math=document.createElement('img');
  math.src='assets/equations/'+entry.id+'.svg';
  math.alt=entry.mathLabel;
  math.loading='lazy';
  formula.append(math);
  const scene=el('p',entry.description);
  scene.prepend(el('strong',t('中庭演示','In the atrium')));
  const refs=el('div','');
  refs.className='sources';
  for(const [label,url] of entry.sources){
    const a=el('a',label+' ↗');
    a.href=url;a.target='_blank';a.rel='noopener noreferrer';
    refs.append(a);
  }
  notes.append(summary,byline,el('p',entry.history),el('p',entry.principle),formula,scene,refs);
  return notes;
}

export const slotLabel=(progress,e)=>progress.has(e.id)?e.title:t('？？？？','????');

export function discoveryPanel(button,dialog){
  const log=discoveries(),counter=button.querySelector('output');
  const list=dialog.querySelector('ol'),total=entries.length;
  const progress=collectProgress(log);
  const strip=document.getElementById('segments');
  let hovering=false,holding=false;
  const reveal=()=>{discover.labelsVisible=hovering||holding};
  strip.addEventListener('pointerenter',e=>{hovering=e.pointerType==='mouse';reveal()});
  strip.addEventListener('pointerleave',()=>{hovering=holding=false;reveal()});
  strip.addEventListener('pointerdown',e=>{holding=e.pointerType!=='mouse';reveal()});
  for(const type of ['pointerup','pointercancel'])strip.addEventListener(type,()=>{holding=false;reveal()});
  window.addEventListener('blur',()=>{hovering=holding=false;reveal()});
  const rows=entries.map(e=>{
    const row=document.createElement('button');
    row.type='button';
    row.onclick=()=>openJournal(e);
    strip.append(row);
    return row;
  });
  const serial=n=>String(n).padStart(2,'0');
  function refresh(){
    for(const [i,e] of entries.entries()){
      const row=rows[i],unlocked=progress.has(e.id),label=slotLabel(progress,e);
      if(row.textContent===label)continue;
      row.textContent=label;
      row.classList.toggle('active',unlocked);
      row.disabled=!unlocked;
      if(unlocked)row.setAttribute('aria-haspopup','dialog');
      row.setAttribute('aria-label',serial(i+1)+' '+(unlocked?label:t('未解锁','Locked')));
    }
    counter.textContent=serial(progress.count)+' / '+serial(total);
    button.setAttribute('aria-label',t('场景互动，已触发 '+progress.count+' 种，共 '+total+' 种','Discoveries, '+progress.count+' of '+total));
    dialog.querySelector('b').textContent=serial(progress.count)+' / '+serial(total);
    dialog.querySelector('progress').value=progress.count/total;
    dialog.querySelector('p').textContent=progress.count===total
      ?t('七个物理典故已全部解锁。展开条目可查看实验原理，刷新后进度清零。','All seven experiments unlocked. Expand an entry for details. Reloading resets progress.')
      :t('轻触场景，收集七个物理典故。展开已解锁的条目查看原理和公式。鼠标移入左侧清单或在手机上按住，可回看现场名称。刷新后进度清零。','Tap objects to find seven experiments. Expand a discovery to explore the physics. Hover over the list or hold it on a touchscreen to see names again. Reloading resets progress.');
  }
  refresh();
  button.onclick=()=>openJournal();
  let focused;
  function openJournal(focus){
    focused=focus;
    let chosen;
    const expanded=focus??entries.find(e=>progress.has(e.id));
    list.replaceChildren();
    for(const e of entries){
      const unlocked=progress.has(e.id);
      const row=document.createElement('li'),num=document.createElement('span');
      num.textContent=serial(entries.indexOf(e)+1);
      row.append(num,document.createTextNode(slotLabel(progress,e)));
      if(unlocked){
        row.append(experimentNotes(e,expanded===e));
        row.className='unlocked';
      }
      if(focus===e){chosen=row;row.classList.add('focused')}
      list.append(row);
    }
    if(!dialog.open){dialog.showModal();dialog.scrollTop=0}
    chosen?.scrollIntoView({block:'nearest'});
  }
  const notice=document.getElementById('discovery-note');
  let hide,latest;
  function renderNotice(){
    notice.textContent=latest.title+' · '+latest.date+' · '+latest.topic+t('。点左侧清单查看原理。','. Open the discovery log to learn more.');
  }
  onLanguageChange(()=>{
    refresh();
    if(latest&&!notice.hidden)renderNotice();
  });
  function discover(kind,reduced){
    const entry=entries.find(e=>e.id===kind);
    if(!entry)return;
    clearTimeout(hide);
    const event=progress.begin(kind);
    const arrive=()=>{
      if(!event.arrive())return;
      refresh();
      if(dialog.open)openJournal(focused);
      if(!reduced)counter.animate([{color:'#ffe28b',textShadow:'0 0 12px #ffad56',transform:'scale(1.15)'},{}],{duration:650});
    };
    refresh();
    notice.hidden=!reduced;
    if(reduced){
      latest=entry;
      renderNotice();
      hide=setTimeout(()=>{notice.hidden=true},5500);
      arrive();
      return {entry,first:false};
    }
    return {entry,first:event.first,arrive,target(){
      const r=counter.getBoundingClientRect();
      return {x:r.left+r.width*.5,y:r.top+r.height*.5};
    }};
  }
  return discover;
}
