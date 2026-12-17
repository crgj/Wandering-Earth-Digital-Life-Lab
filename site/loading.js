import {initLanguage,onLanguageChange,t} from './locale.js';
const credits=document.getElementById('design-credits');
document.getElementById('reader-credits').append(...credits.cloneNode(true).childNodes);
initLanguage();
const loading=document.getElementById('loading');
const lab=document.getElementById('lab');
const caption=document.getElementById('stage');
const reload=document.getElementById('reload');
const stages=[caption.textContent,t('正在载入中庭资源','Loading atrium assets'),t('正在构建中庭','Building the atrium'),t('正在启动全息投影','Starting the projector')];
loading.style.setProperty('--stages',stages.length);
let current=0;

function advance(){
  caption.textContent=stages[++current];
  loading.style.setProperty('--phase',current+1);
}

async function boot(){
  const reader=new URLSearchParams(location.search).has('reader');
  if(!reader&&HTMLScriptElement.supports?.('importmap')&&typeof WebGL2RenderingContext!=='undefined'){
    const {start}=await import('./lab.js');
    if(await start(advance,()=>loading.classList.add('revealing'))){
      await Promise.allSettled(loading.getAnimations().map(animation=>animation.finished));
      loading.remove();
      lab.setAttribute('aria-busy','false');
      lab.inert=false;
      return;
    }
  }
  const {textArchive}=await import('./reader.js');
  const records=document.getElementById('records');
  function render(){
    const open=[...records.querySelectorAll('details')].map(row=>row.open);
    records.replaceChildren();
    textArchive(records);
    if(open.length)records.querySelectorAll('details').forEach((row,i)=>row.open=open[i]);
    document.getElementById('edition').textContent=reader
      ?t('文字版 · 中庭新闻与人物资料','Text edition · Atrium news and character files')
      :t('当前浏览器无法启动三维显示，已切换至文字版。','3D is unavailable in this browser. Showing the text edition.');
  }
  render();
  onLanguageChange(render);
  lab.hidden=true;
  loading.remove();
  document.getElementById('reader').hidden=false;
}

try{
  await boot();
}catch(error){
  console.error(error);
  loading.classList.remove('revealing');
  loading.classList.add('failed');
  caption.textContent=/shader compilation failed/i.test(error.message)?t('三维材质编译失败，请刷新重试','Shader compilation failed. Reload to try again.'):/WebGL/i.test(error.message)
    ?t('三维显示启动失败，请检查 WebGL 2 与硬件加速','Check WebGL 2 and hardware acceleration.')
    :t('中庭载入失败，请重试','Could not load the atrium. Please try again.');
  reload.hidden=false;
  reload.onclick=()=>location.reload();
  const link=document.createElement('a');
  link.href='?reader';link.textContent=t('阅读文字档案','Read the text edition');
  reload.after(link);
}
