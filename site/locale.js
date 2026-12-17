const preference='digital-life-lab.language';
const listeners=new Set();
export let language='zh';
export const t=(zh,en)=>language==='en'?en:zh;
export const onLanguageChange=fn=>listeners.add(fn);

// Keep archive, playlist and exhibit references stable across language changes.
export function bilingual(zh,en){
  const record={...zh};
  for(const key of Object.keys(en)){
    Object.defineProperty(record,key,{enumerable:true,get:()=>t(zh[key],en[key])});
  }
  return record;
}

function update(next){
  language=next;
  document.documentElement.lang=t('zh-CN','en');
  for(const render of listeners)render();
}

export function initLanguage(){
  let saved;
  try{saved=localStorage.getItem(preference)}catch{}
  const preferred=navigator.languages?.[0]||navigator.language||'zh';
  const initial=saved==='en'||saved==='zh'?saved:/^zh(?:-|$)/i.test(preferred)?'zh':'en';
  // Bind only the text node. Inline links, icons and event handlers stay intact.
  for(const el of document.querySelectorAll('[data-en]')){
    const node=[...el.childNodes].find(n=>n.nodeType===3&&n.data.trim());
    const zh=node.data;
    onLanguageChange(()=>{node.data=t(zh,el.dataset.en)});
  }
  for(const [attr,key] of [['title','title'],['aria-label','label'],['alt','alt']]){
    for(const el of document.querySelectorAll('[data-en-'+key+']')){
      const zh=el.getAttribute(attr),en=el.getAttribute('data-en-'+key);
      onLanguageChange(()=>el.setAttribute(attr,t(zh,en)));
    }
  }
  for(const button of document.querySelectorAll('.language')){
    onLanguageChange(()=>{
      button.title=t('切换至英文','Switch to Chinese');
      button.setAttribute('aria-label',button.title);
      const label=button.querySelector('span');
      label.lang=t('en','zh-CN');
      label.textContent=t('EN','中文');
    });
    button.onclick=()=>{
      const next=t('en','zh');
      try{localStorage.setItem(preference,next)}catch{}
      update(next);
    };
  }
  update(initial);
}
