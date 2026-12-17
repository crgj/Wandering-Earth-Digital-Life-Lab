import {t as translate} from './locale.js';
import {molecule} from './physics.js';
// A local, fictional workstation. The display has no access to the host OS.
export function workstation(g,w,h,terminal,seconds){
  const tall=w<h;
  g.save();
  const box=(x,y,a,b,c)=>{g.fillStyle=c;g.fillRect(x,y,a,b)};
  const label=(value,x,y,size,c='#fff')=>{
    g.font='bold '+size+'px Consolas,"Microsoft YaHei",sans-serif';
    g.fillStyle=c;g.fillText(value,x,y);
  };
  const sky=g.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#062fb9');sky.addColorStop(.61,'#4ebaff');sky.addColorStop(1,'#6ae3ff');
  box(0,0,w,h,sky);
  // Contoured hills and a four-pane light source.
  for(let i=0;i<2;i++){
    const turf=g.createLinearGradient(0,h*.56,0,h);
    turf.addColorStop(0,i?'#b7ed41':'#70b447');
    turf.addColorStop(1,i?'#107b28':'#225348');
    g.beginPath();g.moveTo(0,h*(i?.71:.64));
    g.bezierCurveTo(.35*w,h*(i?.43:.92),.69*w,.83*h,w,h*(i?.84:.51));
    g.lineTo(w,h);g.lineTo(0,h);g.closePath();g.fillStyle=turf;g.fill();
  }
  const s=Math.min(w,h)*.185;
  const cx=w*.54,cy=h*.36;
  for(let i=0;i<4;i++){
    const x=i%2,y=i>>1;
    box(cx+(x-1)*s*1.1,cy+(y-1)*s*1.1,s,s,['#ff7343','#91ec4a','#1eb4ff','#ffd548'][i]);
  }
  const step=tall?126:94;
  translate(['计算机','生命档案','回收站'],['PC','Files','Bin']).forEach((name,i)=>{
    const x=33,y=25+step*i;
    box(x,y,51,39,'#effbff');box(x+4,y+4,43,29,i===1?'#ffd36b':'#2169bc');
    box(x+13,y+40,24,5,'#daeff9');label(name,x-12,y+72,19);
  });
  const task=tall?74:46;
  box(0,h-task,w,task,'#0753dd');box(0,h-task,136,task,'#309336');
  label(translate('▦ 开始','▦ Start'),16,h-task*.3,26);
  label('550W',w-104,h-task*.3,25);
  if(!terminal&&seconds>=.92){
    const t=seconds-.92,width=tall?458:1064,height=tall?555:282;
    const x=(w-width)/2,y=tall?h*.38:(h-height)*.29,mid=w/2;
    box(x-4,y-4,width+8,height+8,'#afdcff');
    box(x,y,width,height,'#051529');box(x,y,width,54,'#113fa2');
    label(translate('550W    麦克斯韦妖','550W   Maxwell’s demon'),x+18,y+39,34);
    label('×',x+width-46,y+40,36);
    const top=y+67,bottom=y+height-56;
    box(x,top,width/2,bottom-top,'#092f56');
    box(mid,top,width/2,bottom-top,'#4b2033');
    box(mid-3,top,6,bottom-top,'#59809c');
    for(let i=0;i<36;i++){
      const q=molecule(i,t);
      const px=mid+q.x*(width*.5-16),py=top+15+q.y*(bottom-top-30);
      if(q.passing)box(mid-6,py-12,12,24,'#f7ffe8');
      g.fillStyle=q.fast?'#ff9960':'#6dcaff';
      g.beginPath();g.arc(px,py,tall?12:11,0,2*Math.PI);g.fill();
    }
    label(translate('慢  −','Slow −'),x+20,bottom+39,30,'#88d9ff');
    label(translate('快  +','Fast +'),x+width-100,bottom+39,30,'#ffbe82');
    label(t>2?translate('完成','Done'):translate('分选','Sort'),mid-28,bottom+39,28);
  }
  if(terminal){
    const width=tall?432:914,height=tall?411:276,x=(w-width)*.5,y=h*.44-height/2;
    box(x-5,y-5,width+10,height+10,'#78cdff');
    box(x,y,width,height,'#091921');box(x,y,width,48,'#2264aa');
    label('IDLC   /   550W   CMD',x+14,y+33,26);
    label('×',x+width-37,y+32,31);
    ['> VERIFY DLA:01','> ROOT SERVER   OK','> ARCHIVE       OK','> SIGNAL    100% _'].forEach((s,i)=>{
      label(s,x+20,y+96+i*(tall?79:50),tall?33:38,'#89ffbb');
    });
  }
  g.restore();
}
