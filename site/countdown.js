import {language,t} from './locale.js';
// Start of the mainland release day, independent of the viewer's timezone.
export const releaseDate='2027-02-06';
export const releaseISO=releaseDate+'T00:00:00+08:00';
const premiere=Date.parse(releaseISO);
const pair=n=>String(n).padStart(2,'0');

export function timeLeft(now){
  const seconds=Math.max(0,Math.ceil((premiere-now)/1000));
  const values=[Math.floor(seconds/86400),Math.floor(seconds/3600)%24,Math.floor(seconds/60)%60,seconds%60];
  return {values,released:!seconds,label:seconds?pair(values[0])+t(' 天 ',' d ')+values.slice(1).map(pair).join(':'):t('上映日已到','Release day')};
}

export function projector(){
  let active=false,previousLogo=true,amount=0;
  return {
    get active(){return active},
    get previousLogo(){return previousLogo},
    show(logo){previousLogo=logo;active=true},
    hide(){active=false},
    step(dt,reduced){
      amount=reduced?Number(active):Math.max(0,Math.min(1,amount+(active?1:-1)*dt/1.04));
      return amount*amount*(3-2*amount);
    }
  };
}

// Each glyph is a shallow extrusion built once on first use. All subsequent
// ticks change only a vec4. Segments have bevelled ends and fine open joints.
export function clockGlyphs(sample){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  const positions=new Float32Array(12*4096*4);
  const digits=['abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg'];
  const segments=[
    [64,13,0],[94,38,1],[94,90,1],[64,115,0],[34,90,1],[34,38,1],[64,64,0]
  ];
  const strip=new Path2D('M-25 0 -19 -6 19 -6 25 0 19 6 -19 6Z');
  for(let i=0;i<12;i++){
    ctx.clearRect(0,0,128,128);
    if(i<10){
      segments.forEach(([x,y,turn],j)=>{
        if(!digits[i].includes('abcdefg'[j]))return;
        ctx.save();
        ctx.translate(i===1?64:x,y);
        if(turn)ctx.rotate(Math.PI/2);
        ctx.fill(strip);
        ctx.restore();
      });
    }else if(i===10){
      ctx.fillRect(57,32,14,14);ctx.fillRect(57,82,14,14);
    }else if(language==='en'){
      ctx.fill(new Path2D('M24 14H60Q109 14 109 64Q109 114 60 114H24ZM40 30V98H60Q92 98 92 64Q92 30 60 30Z'),'evenodd');
    }else{
      // Vector 天 keeps the day unit available in webviews without CJK fonts.
      ctx.fill(new Path2D('M18 16H110V29H72L71 51H120V65H76Q84 93 122 102L114 116Q76 104 65 75Q55 103 14 116L6 103Q44 92 54 65H8V51H56L57 29H18Z'));
    }
    const glyph=sample(ctx,4096);
    positions.set(glyph,i*4096*4);
  }
  return positions;
}
