import {bilingual,t} from './locale.js';
import {cast} from './cast.js';
import {views} from './lib/views.js';

const english={
  'navigator-badge-360-4x':{
    name:'Liu Peiqiang',identity:'Astronaut',role:'Astronaut aboard the Navigator space station',event:'The Jupiter crisis',
    intro:'Liu Peiqiang was a pilot. He met Han Duoduo while training to be an astronaut in Gabon. They married and had a son, Liu Qi.',
    story:'Liu Qi was four when his father left for the Navigator. He promised to come home when his son could see Jupiter with the naked eye. Seventeen years later, a rescue team tried to ignite Jupiter’s atmosphere, but the engine plume fell short. Liu Peiqiang detached the hibernation module and flew the station into the plume. The fuel left on board lit up Jupiter’s sky.'
  },
  'han-ziang-360-4x':{
    name:'Han Zi’ang',identity:'Driver',role:'Senior heavy transporter driver',event:'Frozen Shanghai',
    intro:'Han Zi’ang was Liu Qi’s maternal grandfather. When Liu Peiqiang left for the space station, Han became the boy’s guardian. Later, he adopted a little girl.',
    story:'Shanghai was home. During the flood, a sea of hands passed a baby girl to Han. He took her in and gave her his late daughter’s name. Years later, during the Jupiter crisis, a rescue team requisitioned his truck. Han and his grandchildren set out to deliver a reactor core. Passing through Shanghai, he told the children about the city he remembered. He never made it out of the frozen towers.'
  },
  'han-duoduo-360-4x':{
    name:'Han Duoduo',identity:'Student',role:'Middle school student in Beijing No. 3 Underground City',event:'A broadcast from Sulawesi',
    intro:'Rescued from the flood and adopted by Han Zi’ang, Duoduo grew up with her brother Liu Qi in Beijing No. 3 Underground City. Her grandfather’s stories taught her what Shanghai had once been.',
    story:'At Lunar New Year, Duoduo followed her brother up to the surface in secret. When the Jupiter crisis struck, they joined a rescue team heading south. At Sulawesi Steering Engine No. 3, the firing pin would not budge. Many crews had already withdrawn. Duoduo picked up the microphone and asked the world for help. One by one, the trucks turned back.'
  },
  'han-duoduo-adult-360-4x':{
    name:'Han Duoduo',identity:'Cadet',role:'Astronaut cadet at the Gabon base',event:'The space elevator crisis',
    intro:'Han Duoduo was Han Zi’ang’s daughter and Liu Qi’s mother. Years later, her father gave her name to the granddaughter he adopted, Liu Qi’s little sister.',
    story:'In Gabon, Liu Peiqiang came to see Duoduo with an armful of roses. When attackers took control of the space elevator, the two fought them inside the cabin. Years later, gravely ill, Duoduo wanted one last look at home. Liu flew her back to Shanghai. Below them, the streets and buildings lay beneath the sea.'
  },
  'zhou-zhezhi-360-4x':{
    name:'Zhou Zhezhi',identity:'Diplomat',role:'Chinese delegate to the United Earth Government',event:'The lunar crisis and global ignition',
    intro:'Zhou Zhezhi championed the Moving Mountain Project. With his student Hao Xiaoxi, he sought support at the UEG for a plan to take Earth with humanity as it left the solar system.',
    story:'Fragments of the Moon were closing in. The planetary engines had to fire on time. Tokyo and Dulles were online, but there was still no word from the Beijing root server. Some delegates wanted to abort. Zhou insisted on ignition as the countdown reached zero. At last, Beijing reconnected. The engines fired as one.'
  },
  'jia-de-360-4x':{
    name:'Attacker',identity:'Impostor',role:'Space elevator attacker',event:'Gabon base · Stolen identity',
    intro:'An attacker used Han Duoduo’s identity to join the group boarding the space elevator in Gabon. The public film credits do not give her real name.',
    story:'The elevator launched unexpectedly after its control system was breached. In the cabin, Liu Peiqiang noticed a second passenger wearing a badge that read Han Duoduo. Once the passengers were locked into their seats, the attacker tore off the real Duoduo’s badge, snatched the roses from her hands and tossed them back to Liu.'
  }
};

export const archives=cast.map(record=>{
  const en=english[record.id],part=record.film==='流浪地球2'?2:1;
  return bilingual({
    ...record,part,label:record.name+' · '+record.identity,
    view:views[record.id],
    thumb:'assets/thumbs/'+record.id+'.webp',
    src:'assets/draw/'+record.id+'.sog',
    mobile:'assets/draw/'+record.id+'.mobile.sog',
    extra:'assets/draw/'+record.id+'.extra.sog'
  },{
    ...en,label:en.name+' · '+en.identity,
    film:part===2?'The Wandering Earth II':'The Wandering Earth'
  });
});

export const filmSuffix=file=>t('　《'+file.film+'》',' · '+file.film);
export const number = i=>String(i+1).padStart(2,'0');
