import {onLanguageChange,t} from './locale.js';
import {channels,onAir} from './news.js';

// The reader uses the same clock as both displays. When browsing a
// channel the story order stays fixed, even when the physical panel advances.
export function bulletinReader(dialog,button){
  const filters=dialog.querySelector('.channels');
  const feed=dialog.querySelector('.dispatches');
  const stations=Object.values(channels);
  let entries=[];
  function dispatch(screen,record){
    const root=document.createElement('article');
    const source=document.createElement('small'),headline=document.createElement('h3'),text=document.createElement('p');
    root.append(source,headline,text);
    feed.append(root);
    let last;
    return seconds=>{
      const live=onAir(screen,seconds);
      const {channel,story:item}=record??live;
      if(last===live)return;
      last=live;
      root.classList.toggle('live',item===live.story);
      if(record&&headline.textContent)return;
      const n=String(channel.stories.indexOf(item)+1).padStart(2,'0');
      source.textContent=channel.code+' / '+n+'　'+(record?item.topic:channel.name+'　·　'+item.topic);
      headline.textContent=item.headline;
      text.textContent=item.body;
    };
  }
  function select(channel){
    feed.replaceChildren();
    const screen=channel===channels.orbit?'orbit':'links';
    entries=channel?channel.stories.map(story=>dispatch(screen,{channel,story})):
      [dispatch('orbit'),dispatch('links')];
    [...filters.children].forEach((el,i)=>el.setAttribute('aria-pressed',String(stations[i-1]===channel)));
    feed.scrollTop=0;
    update(clock);
  }
  for(const channel of [undefined,...stations]){
    const item=document.createElement('button');
    const label=()=>item.textContent=channel?.name??t('正在播出','Live');
    label();
    onLanguageChange(label);
    item.onclick=()=>select(channel);
    filters.append(item);
  }
  let clock=0;
  function update(seconds){
    clock=seconds;
    if(dialog.open)for(const render of entries)render(seconds);
  }
  button.onclick=()=>{
    dialog.showModal();
    select(undefined);
  };
  return update;
}
