import {t} from './locale.js';
import {portraitThumb} from './menu.js';
import {archives,number} from './archives.js';
import {channels} from './news.js';

// Independent of Three.js, the GPU, image codecs and portrait transfers.
export function textArchive(root,doc=document){
  function element(tag,text=''){
    const node=doc.createElement(tag);
    node.textContent=text;
    return node;
  }
  function row(label,paragraphs,open=false,file){
    const entry=element('details');
    entry.open=open;
    const title=element('summary',label);
    if(file)title.append(portraitThumb(file,doc),element('small',file.identity+t('　《'+file.film+'》',' · '+file.film)));
    entry.append(title,...paragraphs.map(p=>element('p',p)));
    root.append(entry);
  }
  archives.forEach((file,i)=>{
    row(number(i)+'　'+file.name,[file.year+'　'+file.role,file.intro,file.event,file.story],i===0,file);
  });
  root.append(element('p',t('以下为电影设定改编的虚构新闻，包含两部影片的剧情。','These fictional dispatches contain spoilers for both films.')));
  for(const channel of Object.values(channels)){
    root.append(element('h2',channel.name));
    for(const {headline,body} of channel.stories)row(headline,[body]);
  }
}
