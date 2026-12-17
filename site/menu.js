import {filmSuffix} from './archives.js';
import {onLanguageChange} from './locale.js';

export function portraitThumb(file,doc=document){
  const photo=doc.createElement('img');
  photo.className='portrait-thumb';
  photo.alt='';
  photo.width=photo.height=36;
  photo.decoding='async';
  photo.draggable=false;
  photo.src=file.thumb;
  return photo;
}

export function personButton(file,index,select,doc=document){
  const button=doc.createElement('button'),name=doc.createElement('span');
  name.className='person-name';
  button.className='person';
  const identity=doc.createElement('span');
  identity.className='person-identity';
  button.append(name,portraitThumb(file,doc),identity);
  const edition=doc.createElement('span');
  edition.className='edition';
  edition.textContent=file.part===2?'Ⅱ':'Ⅰ';
  button.append(edition);
  button.style.setProperty('--order',index);
  function render(){
    name.textContent=file.name;
    identity.textContent=file.identity;
    button.title=file.label+filmSuffix(file);
    button.setAttribute('aria-label',button.title);
  }
  render();
  onLanguageChange(render);
  button.setAttribute('aria-pressed','false');
  button.onclick=()=>select(index);
  return button;
}

// The disclosure owns keyboard focus. Selecting a person is independent of
// opening the list, so inspecting the menu never starts a model transfer.
export function archiveMenu(parent,panel,buttons,onOpen=()=>{}){
  let expanded=true,current=0,restore=false;
  function set(open){
    expanded=open;
    panel.inert=!open;
    panel.dataset.open=String(open);
    parent.setAttribute('aria-expanded',String(open));
  }
  parent.addEventListener('click',()=>{
    set(!expanded);
    if(expanded)onOpen();
  });
  parent.addEventListener('keydown',event=>{
    if(event.key!=='ArrowRight'&&event.key!=='ArrowDown')return;
    event.preventDefault();event.stopPropagation();
    set(true);onOpen();
    buttons[current].focus();
  });
  panel.addEventListener('keydown',event=>{
    if(event.key==='Escape'||event.key==='ArrowLeft'){
      event.preventDefault();event.stopPropagation();
      set(false);parent.focus();
    }else if(event.key==='ArrowDown'||event.key==='ArrowUp'){
      event.preventDefault();event.stopPropagation();
      const index=Array.from(buttons).indexOf(event.target);
      buttons[(index+(event.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
    }
  });
  parent.setAttribute('aria-expanded','true');
  panel.dataset.open='true';
  return {
    current(index){current=index},
    suspend(active){
      if(active){restore=expanded;set(false)}
      else if(restore){restore=false;set(true)}
    }
  };
}
