import {onLanguageChange,t} from './locale.js';
import {discoveryPanel} from './exhibits.js';
import {archiveMenu,personButton,portraitThumb} from './menu.js';
import {projector,timeLeft,releaseDate,releaseISO} from './countdown.js';
import {roomRenderer} from './room-renderer.js';
import {frameRate,resolutionScale,renderProfile} from './fps.js';
import {bulletinReader} from './bulletins.js';
import {emblems} from './emblems.js';
import {createSculpture} from './sculpture.js';
import {callout} from './callout.js';
import {centerY,portraitY} from './dimensions.js';
import * as T from 'three';
import {archives,number} from './archives.js';
import {buildAtrium,loadAtriumAssets} from './atrium.js';
import {createPortrait,fetchPortrait} from './portrait.js';
import {selectArchive} from './selection.js';
import {viewControls,soundscape} from './controls.js';
import {enterAtrium} from './startup.js';

const $=id=>document.getElementById(id);
const canvas=$('viewport'),lab=$('lab'),entry=document.querySelector('.entry');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const text=(id,value)=>$(id).textContent=value;
const toggleTitle=(id,label)=>{
  $(id).title=label;$(id).setAttribute('aria-label',label);
};
const audio=soundscape(),projection=projector();
const releaseDay=releaseDate.replaceAll('-','.');
let released=Date.now()>=Date.parse(releaseISO);
let menu,selected=0,displayed=-1,isLogo=true,markIndex=0;

function annotate(){
  const mark=emblems[markIndex];
  const countdown=projection.active;
  const caption=countdown?{
    name:t('流浪地球3','The Wandering Earth III'),latin:'THE WANDERING EARTH III',
    role:released?t('上部 · 上映日已到','Part I · Release day'):t('上部 · 上映倒计时','Part I · Countdown'),year:releaseDay
  }:isLogo?{
    ...mark,name:t(mark.name,mark.name==='550W'?'550W':mark.latin),role:t('标志档案','Emblem'),
    year:number(markIndex)+' / '+number(emblems.length-1)
  }:archives[displayed];
  for(const key of ['name','latin','year'])text(key,caption[key]);
  text('role',caption.identity??caption.role);
  if(!isLogo&&!countdown)$('name').append(portraitThumb(caption));
  $('bio').classList.toggle('emblem',isLogo||countdown);
  $('bio').setAttribute('aria-label',countdown?caption.role:isLogo?t('标志全息投影','Emblem projection'):t('生命档案','Life archives'));
  $('advance').hidden=countdown||!isLogo;
  $('open').hidden=countdown||isLogo;
  $('release').setAttribute('aria-pressed',String(countdown));
  text('project-label',countdown?t('收起','Close'):t('投影','Project'));
  $('release').title=t((countdown?'收起':'投影')+(released?'电影标志':'上映倒计时')+' · 《流浪地球3》上部 · 北京时间 '+releaseDay+' 零点',
    (countdown?'Close':'Project')+(released?' film emblem':' countdown')+' · The Wandering Earth III, Part I · '+releaseDay+' at 00:00 Beijing time');
  text('form',t(countdown?(projection.previousLogo?'返回标志':'返回肖像'):isLogo?'显示肖像':'显示标志',
    countdown?'Back':isLogo?'Portrait':'Emblem'));
  $('bio').hidden=false;
  if(!lab.inert&&!reduced.matches)$('bio').animate([{opacity:.12,translate:'12px 0'},{opacity:1,translate:'0 0'}],{duration:420});
}

function renderFile(record){
  for(const key of ['story','event'])text(key,record[key]);
  for(const key of ['name','intro','role','year'])text('file-'+key,record[key]);
  $('file-name').append(portraitThumb(record));
  text('file-film',t('《'+record.film+'》',record.film));
}

function display(record,count){
  displayed=archives.indexOf(record);
  menu.current(displayed);
  $('people').style.setProperty('--row',displayed);
  $('people').classList.add('has-selection');
  renderFile(record);
  text('file-id','DLA – 0'+number(displayed));
  text('count',count.toLocaleString('en-US'));
  text('now',number(displayed));
  for(const [i,button] of [...$('people').children].entries()){
    button.setAttribute('aria-pressed',String(displayed===i));
  }
  if(!isLogo)annotate();
  if(selected===displayed)clearLoading();
}

let pending=-1;
const notice=document.querySelector('.load');
function clearLoading(){
  if(pending!==-1){
    const button=$('people').children[pending];
    button.removeAttribute('aria-busy');
  }
  notice.hidden=true;
  pending=-1;
}

const nextFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve));

export async function start(advance,reveal){
  const profile=renderProfile(innerWidth,innerHeight,matchMedia('(pointer:coarse)').matches);
  const options={antialias:!profile.compact,powerPreference:'high-performance',alpha:false};
  const context=canvas.getContext('webgl2',options);
  if(!context)return false;
  const renderer=new T.WebGLRenderer({canvas,context,...options});
  renderer.setClearColor(0x070c12);
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(39,1,.08,122);
  camera.layers.enable(1);
  const center=new T.Vector3(0,centerY,0);
  const scaleFor=resolutionScale();
  let scale=1;
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h)return;
    renderer.setDrawingBufferSize(w,h,profile.ratio(w,h,devicePixelRatio)*scale);
  }
  resize();
  new ResizeObserver(resize).observe(canvas);
  advance();
  const [sculpture,assets]=await Promise.all([
    createSculpture(scene,$('chapter')),loadAtriumAssets()
  ]);
  advance();
  await nextFrame();
  const discover=discoveryPanel($('discover'),$('journal'));
  const room=buildAtrium(scene,sculpture.shared,{...assets,compact:profile.compact,discover});
  const render=roomRenderer(renderer,scene,camera,profile.compact);
  const label=callout(scene,camera,center,$('bio'));
  const controls=viewControls(canvas,camera,center);
  const portrait=createPortrait(scene,renderer,new T.Vector3(0,portraitY,0),display,sculpture.shared,
    ()=>projection.active?stopProjection():select(selected),
    (ray,reduced)=>{
      const kind=room.tap(ray,controls.ripple,reduced);
      if(kind)audio.chime(({tree:659,grass:587,staff:293,screen:784,injector:98,floor:392,hoist:523,wall:440})[kind]);
    },()=>controls.homeEye(displayed));
  $('home').onclick=controls.reset;
  $('overview').onclick=controls.toggleOverview;
  function renderTransfer(){
    if(notice.hidden)return;
    const status=!$('retry').hidden?t('载入失败','Load failed'):
      $('transfer').value===1?t('正在解码','Decoding'):t('正在载入','Loading');
    text('status',archives[selected].label+' · '+status);
  }
  const request=selectArchive((i,signal)=>fetchPortrait(archives[i],signal,renderer,fraction=>{
    if(signal.aborted||pending!==i)return;
    $('transfer').value=fraction;
    if(fraction===1)renderTransfer();
  },profile),target=>{
    controls.reset();
    portrait.queue(target,true);
    notice.hidden=true;
  });

  function cancel(){
    request.cancel();
    portrait.cancelPending();
    clearLoading();
    selected=Math.max(displayed,0);
  }
  function stopProjection(){
    if(!projection.active)return;
    projection.hide();
    if(!projection.previousLogo&&displayed>=0)portrait.showPortrait();
    annotate();
  }
  function select(i){
    stopProjection();
    const index=(i+archives.length)%archives.length;
    if(index===pending)return;
    cancel();
    selected=index;
    if(selected===displayed){
      portrait.showPortrait();
      controls.reset();
      return;
    }
    pending=index;
    $('people').children[index].setAttribute('aria-busy','true');
    $('retry').hidden=true;
    $('transfer').hidden=false;
    $('transfer').removeAttribute('value');
    notice.hidden=false;
    renderTransfer();
    request(index).catch(error=>{
      if(index!==pending)return;
      console.error(error);
      clearLoading();
      notice.hidden=false;
      $('transfer').hidden=true;
      $('retry').hidden=false;
      renderTransfer();
    });
  }
  annotate();
  text('total',number(archives.length-1));
  text('cast-total',' / '+number(archives.length-1));
  archives.forEach((file,i)=>$('people').append(personButton(file,i,select)));
  $('prev').onclick=()=>select(selected-1);
  $('next').onclick=()=>select(selected+1);
  $('retry').onclick=()=>select(selected);
  $('release').onclick=()=>{
    if(projection.active){stopProjection();return}
    cancel();
    controls.reset();
    projection.show(isLogo||displayed<0);
    portrait.showLogo();
    showTime();
    annotate();
  };
  $('form').onclick=()=>{
    if(projection.active){stopProjection();return}
    if(isLogo)select(selected);
    else{cancel();controls.reset();portrait.showLogo()}
  };
  $('film').onclick=()=>{
    stopProjection();cancel();plan(false);controls.reset();portrait.showLogo();
    sculpture.film(reduced.matches);
  };
  $('advance').onclick=()=>{cancel();portrait.showLogo();sculpture.next(reduced.matches)};
  $('open').onclick=()=>{
    cancel();
    portrait.showPortrait();
    lab.classList.add('reading');
    $('file').showModal();
    $('file').scrollTop=0;
  };
  const news=bulletinReader($('news'),$('broadcast'));
  $('guide').onclick=()=>$('help').showModal();
  menu=archiveMenu($('archive'),$('index'),$('people').children,()=>plan(false));
  $('about').onclick=lab.querySelector('button.brand').onclick=()=>$('institute').showModal();
  const coordinates=matchMedia('(min-width:971px)');
  lab.addEventListener('pointermove',event=>{
    if(!coordinates.matches)return;
    const x=event.clientX/innerWidth,y=event.clientY/innerHeight;
    text('xy','X '+x.toFixed(3)+' · Y '+y.toFixed(3));
  });
  const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',timeStyle:'medium'});
  $('timer').dateTime=releaseISO;
  text('release-day',releaseDay);
  let interval;
  function showTime(){
    const now=Date.now(),left=timeLeft(now);
    text('clock',clock.format(now));
    text('timer',left.label);
    if(left.released!==released){
      released=left.released;
      annotate();
    }
    $('release-detail').hidden=released;
    sculpture.setTime(left.values);
    clearTimeout(interval);
    if(!document.hidden)interval=setTimeout(showTime,1000-now%1000);
  }
  showTime();
  document.addEventListener('visibilitychange',showTime);
  for(const dialog of document.querySelectorAll('dialog')){
    dialog.querySelector('[data-close]').onclick=()=>dialog.close();
    dialog.addEventListener('close',()=>lab.classList.remove('reading'));
    dialog.addEventListener('click',e=>{
      const r=dialog.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
    });
  }
  $('sound').onclick=()=>{
    const enabled=$('sound').getAttribute('aria-pressed')!=='true';
    audio.switchAudio(enabled);
    $('sound').setAttribute('aria-pressed',String(enabled));
    renderTools();
  };
  if(!document.fullscreenEnabled)$('expand').hidden=true;
  $('expand').onclick=async()=>{
    if(document.fullscreenElement)await document.exitFullscreen();
    else await lab.requestFullscreen();
  };
  document.addEventListener('fullscreenchange',()=>{
    const full=!!document.fullscreenElement;
    $('expand').querySelector('use').setAttribute('href',full?'#exit':'#fullscreen');
    renderTools();
  });
  lab.addEventListener('click',e=>{if(e.target.closest('button'))audio.chime()});
  canvas.addEventListener('click',()=>audio.chime(196));

  // The first visit assembles the room automatically. A blueprint session
  // restores the reference's hold-to-enter interaction on demand.
  let planning=false,preview=false,holdStart=null;
  function renderTools(){
    const sound=$('sound').getAttribute('aria-pressed')==='true';
    const overview=$('overview').getAttribute('aria-pressed')==='true';
    toggleTitle('sound',sound?t('关闭声音','Mute'):t('开启声音','Sound on'));
    toggleTitle('expand',document.fullscreenElement?t('退出全屏','Exit full screen'):t('全屏','Full screen'));
    const view=overview?t('返回投影','Projector'):t('中庭全景','Overview');
    const mode=planning?t('返回中庭','Atrium'):t('蓝图模式','Blueprint');
    $('overview').querySelector('span').textContent=view;
    $('plan').querySelector('span').textContent=mode;
    toggleTitle('overview',view+' (V)');
    toggleTitle('plan',mode);
  }
  onLanguageChange(()=>{
    if(displayed>=0)renderFile(archives[displayed]);
    renderTools();
    renderTransfer();
    showTime();
    annotate();
  });
  function stopHolding(){
    holdStart=null;
    $('hold').style.setProperty('--progress','0%');
  }
  function plan(enabled){
    stopHolding();
    if(enabled){stopProjection();cancel()}
    if(enabled!==planning)menu.suspend(enabled);
    planning=enabled;
    entry.hidden=!enabled;
    lab.classList.toggle('planning',enabled);
    $('plan').setAttribute('aria-pressed',String(enabled));
    renderTools();
  }
  $('plan').onclick=()=>plan(!planning);
  $('hold').onpointerdown=e=>{
    $('hold').setPointerCapture(e.pointerId);holdStart=performance.now();
  };
  $('hold').oncontextmenu=e=>e.preventDefault();
  $('hold').onlostpointercapture=stopHolding;
  $('hold').onclick=e=>{if(e.detail===0)plan(false)};
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented||lab.inert||!$('graphics').hidden||e.altKey||e.ctrlKey||e.metaKey||document.querySelector('dialog[open]'))return;
    if(e.code==='Space'&&(!e.target.closest('button')||e.target===$('hold')||planning)){
      e.preventDefault();
      if(!e.repeat){if(planning)holdStart=performance.now();else preview=true}
    }
    if(e.repeat)return;
    if(e.key==='Escape')plan(false);
    if(e.key.toLowerCase()==='v')controls.toggleOverview();
    if(e.key.toLowerCase()==='r')controls.reset();
    if(!planning&&e.key==='ArrowRight')select(selected+1);
    if(!planning&&e.key==='ArrowLeft')select(selected-1);
  });
  document.addEventListener('keyup',e=>{if(e.code==='Space'){preview=false;stopHolding()}});
  window.addEventListener('blur',()=>{preview=false;stopHolding();controls.release()});
  plan(new URLSearchParams(location.search).has('blueprint'));
  advance();
  let broadcastStart=performance.now();
  let last=broadcastStart,time=0,progress=0;
  function tick(now,phase){
    if(phase)broadcastStart=last=now;
    const dt=Math.min(.4,Math.max(0,(now-last)/1000));last=now;
    if(!reduced.matches)time+=dt;
    if(holdStart!==null){
      const charge=Math.min(1,(now-holdStart)/950);
      $('hold').style.setProperty('--progress',charge*100+'%');
      if(charge>=1){plan(false);audio.chime(329.63)}
    }
    const target=planning||preview?0:1;
    progress=reduced.matches?target:T.MathUtils.clamp(progress+dt*(target? .78:-1.57),0,1);
    const build=phase?.previewBuild??progress*progress*(3-2*progress);
    const {yaw,overview}=controls.update(dt,displayed,build,$('file').open,reduced.matches,time);
    if($('overview').getAttribute('aria-pressed')!==String(overview)){
      $('overview').setAttribute('aria-pressed',String(overview));
      renderTools();
    }
    const reading=!!document.querySelector('dialog[open]');
    const field=portrait.update(dt,camera,yaw,build,reduced.matches,reading,time);
    const timerMix=projection.step(dt,reduced.matches);
    const currentMark=sculpture.update(dt,time,yaw,field,build,controls.breeze,canvas.height,!reading&&!reduced.matches,timerMix);
    if(isLogo!==(field>.5)||currentMark!==markIndex){
      isLogo=field>.5;
      markIndex=currentMark;
      annotate();
    }
    const broadcast={seconds:Math.max(0,(now-broadcastStart)/1000),reduced:reduced.matches};
    const impact=room(time,build,camera,controls.breeze,controls.ripple,field,yaw,broadcast);
    news(broadcast.seconds);
    label(yaw,build,lab.inert||reading||room.isFalling(),dt,reduced.matches);
    render(build,broadcast.seconds,impact);
    return progress===target;
  }
  // Keep the original wireframe fly-in. Only a rendered, fully built frame
  // (or the requested blueprint) unlocks the console.
  renderer.debug.onShaderError=(gl,program,vertex,fragment)=>{
    const detail=[gl.getProgramInfoLog(program),gl.getShaderInfoLog(vertex),gl.getShaderInfoLog(fragment)].filter(Boolean).join('\n');
    throw Error('WebGL shader compilation failed\n'+detail);
  };
  await enterAtrium(context,nextFrame,tick,reveal);
  renderer.debug.onShaderError=null;
  const meter=frameRate();
  function resumeClock(){
    last=performance.now();
    meter.reset();
    controls.release();
    text('fps','--');
  }
  let lost=false,interrupted=-1;
  document.addEventListener('visibilitychange',resumeClock);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    lost=true;
    interrupted=pending;
    cancel();
    portrait.releaseTextures();
    render.releaseTargets();
    for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
    $('graphics').hidden=false;
    resumeClock();
  });
  $('resume').onclick=()=>location.reload();
  canvas.addEventListener('webglcontextrestored',()=>{
    // Three.js has rebuilt its internal GL state. Repaint both offscreen
    // targets even if the camera, time and display dimensions did not move.
    render.invalidate();
    resize();
    resumeClock();
    lost=false;
    $('graphics').hidden=true;
    if(interrupted!==-1)select(interrupted);
    interrupted=-1;
  });
  renderer.setAnimationLoop(now=>{
    if(lost||document.hidden||!canvas.clientWidth||!canvas.clientHeight)return;
    const fps=meter.frame(now);
    if(fps!==null){
      text('fps',fps);
      const targetScale=scaleFor(fps);
      if(targetScale!==scale){
        scale=targetScale;
        resize();
      }
    }
    tick(now);
  });
  return true;
}
