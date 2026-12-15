const loading=document.getElementById('loading');
const lab=document.getElementById('lab');
const caption=document.getElementById('stage');
const reload=document.getElementById('reload');
const stages=[caption.textContent,'正在载入中庭资源','正在构建中庭','正在启动全息投影'];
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
  textArchive(document.getElementById('records'));
  document.getElementById('edition').textContent=reader?'文字版 · 中庭新闻与人物资料':'当前浏览器无法启动三维显示，已切换至文字版。';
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
  caption.textContent=/shader compilation failed/i.test(error.message)?'三维材质编译失败，请刷新重试':/WebGL/i.test(error.message)
    ?'三维显示启动失败，请检查 WebGL 2 与硬件加速'
    :'中庭载入失败，请重试';
  reload.hidden=false;
  reload.onclick=()=>location.reload();
  const link=document.createElement('a');
  link.href='?reader';link.textContent='阅读文字档案';
  reload.after(link);
}
