import {bilingual,t} from './locale.js';

// Fictional dispatches for the memorial. Spaces mark line breaks on the narrow pillar.
function story(diagram,readout,zh,en){
  return bilingual(
    {...zh,lines:zh.heading.split(' '),headline:zh.heading.replaceAll(' ',''),diagram,readout},
    {...en,lines:en.heading.split('/'),headline:en.heading.replaceAll('/',' ')}
  );
}

export const channels={
  orbit:{get name(){return t('所内快讯','Lab News')},code:'IDLC',seconds:12,offset:2,stories:[
    story('network','2032',
      {topic:'2032 · 北京',heading:'数字生命 研究所成立',body:'约二十名研究员在北京会合。神经科学家与人工智能研究者将共同探索人的意识能否在计算机中延续。'},
      {topic:'2032 · Beijing',heading:'The lab/opens',body:'Some twenty researchers meet in Beijing. Can human consciousness live on in a computer?'}),
    story('wave','BCI',
      {topic:'采集室',heading:'研究组试用 头戴接口',body:'采集室披露新设备。研究人员将传感器布置在头部外侧，隔着头皮记录脑活动。'},
      {topic:'Acquisition',heading:'A wearable/interface',body:'The team is testing a headset that uses sensors to record brain activity through the scalp.'}),
    story('card','YAYA',
      {topic:'实验记录',heading:'图丫丫完成 意识备份',body:'车祸后，图丫丫从医院被送到研究所。研究人员在她生命垂危时完成数字备份，红色的数字生命卡保存了这份数据。'},
      {topic:'Lab notes',heading:'A backup/for Yaya',body:'After the crash, Tu Yaya was rushed to the lab. With little time left, the team saved her mind on a red card.'}),
    story('wave','120 S',
      {topic:'计算室',heading:'丫丫每次 只有两分钟',body:'图恒宇再次启动模拟环境。受 550A 算力限制，丫丫的数字生命每次只能维持约两分钟。'},
      {topic:'Computing',heading:'Just two/minutes',body:'Tu Hengyu restarts the simulation. On the 550A, his daughter’s digital life lasts just two minutes at a time.'}),
    story('room','ROOM',
      {topic:'环境组',heading:'数字房间 复原童年',body:'数字房间里有两张床、两道门和一张小书桌。丫丫熟悉的物件清晰可见，墙上的部分照片却模糊了。'},
      {topic:'Environment',heading:'A room/remembered',body:'Two beds, two doors and a little desk. Yaya’s belongings are clear, but some photographs on the wall are blurred.'}),
    story('network','MEM',
      {topic:'伦理讨论',heading:'重启以后 她还记得吗',body:'丫丫反复向父亲提起同一道题。如果一段数字生命只能维持两分钟，它能积累新记忆吗？'},
      {topic:'Ethics',heading:'Will she/remember?',body:'Yaya keeps asking her father about the same problem. Can a mind form new memories in just two minutes?'}),
    story('card','2041',
      {topic:'2041 · 通告',heading:'数字生命 计划遭禁',body:'《禁止生命数字化条例》出台，北京研究所的数字生命项目停止。参与者可以自行决定保留还是销毁个人备份。'},
      {topic:'2041 · Notice',heading:'Digital life/banned',body:'A new ban ends the Beijing project. Each participant may keep or destroy their own backup.'}),
    story('network','550',
      {topic:'人员调动',heading:'团队转向 量子计算',body:'原项目部分成员参与组建智能量子计算机重点实验室。团队将把计算能力用于大规模工程建设。'},
      {topic:'Personnel',heading:'A quantum/shift',body:'Some staff have helped set up a quantum computing lab to support engineering projects on a planetary scale.'}),
    story('card','550W',
      {topic:'2058 · 机房',heading:'红色生命卡 接入主机',body:'图恒宇将女儿的数字生命卡接入 550W。他希望这一次，丫丫能从童年一直走到老年。'},
      {topic:'2058 · Server room',heading:'The red/card',body:'Tu Hengyu connects his daughter’s card to the 550W. He hopes that this time Yaya will live to grow old.'}),
    story('map','BJ',
      {topic:'2058 · 北京',heading:'先遣一队 潜入旧址',body:'马兆和图恒宇随先遣队潜入被水淹没的北京互联网中心，争取在点火前重启北京根服务器。'},
      {topic:'2058 · Beijing',heading:'Into the/flood',body:'Ma Zhao and Tu Hengyu dive into Beijing’s flooded internet center to restart its root server before ignition.'}),
    story('wave','SOS',
      {topic:'抢修现场',heading:'水涌入机房 马兆遇险',body:'马兆的腿被卡住，无法脱身。他把最后一组密码交给图恒宇，让他继续完成北京节点的重启任务。'},
      {topic:'Recovery team',heading:'Ma Zhao/trapped',body:'Water floods the server room. With his leg pinned, Ma Zhao gives Tu Hengyu the last code to finish the restart.'}),
    story('room','LINK',
      {topic:'验证记录',heading:'图恒宇回到 数字房间',body:'丫丫记住了密码。在数字房间里，来自 2037 年备份的图恒宇和女儿一起完成了北京节点的密钥输入。'},
      {topic:'Verification',heading:'Back in/her room',body:'Yaya remembers the code. In the digital room, she and the 2037 backup of her father enter the Beijing key together.'})
  ]},
  links:{get name(){return t('联合政府新闻','UEG News')},code:'UEG',seconds:15,stories:[
    story('map','10 000',
      {topic:'联合政府 · 行星工程',heading:'移山计划公布发动机布局',body:'按移山计划，地表将建造一万座行星发动机，推动地球离开太阳系，前往约 4.2 光年外的半人马座α星系。'},
      {topic:'UEG · Engineering',heading:'Moving Mountain unveils the engine plan',body:'Ten thousand planetary engines will propel Earth out of the solar system toward Alpha Centauri, some 4.2 light-years away.'}),
    story('orbit','LUNA',
      {topic:'月面工程',heading:'三座逐月发动机列入计划',body:'工程人员计划在月面建造三座发动机，将月球推离原有轨道，为地球启程创造条件。'},
      {topic:'Lunar engineering',heading:'Three engines planned for the Moon',body:'Engineers plan to move the Moon out of its orbit with three lunar engines, clearing the way for Earth’s departure.'}),
    story('wave','2044',
      {topic:'2044 · 加蓬',heading:'太空电梯基地遭袭',body:'加蓬基地上空出现失控的无人机群。正在当地训练的刘培强和韩朵朵卷入了这场危机。'},
      {topic:'2044 · Gabon',heading:'Space elevator base under attack',body:'Drones have gone out of control over the Gabon base. Astronaut cadets Liu Peiqiang and Han Duoduo are caught in the attack.'}),
    story('orbit','ARK',
      {topic:'轨道快讯',heading:'方舟号空间站坠落',body:'方舟号空间站在太空电梯危机中坠毁。计划用星际飞船运送人类前往新家园的方舟计划遭受重创。'},
      {topic:'Orbital bulletin',heading:'Ark station falls to Earth',body:'The loss of the Ark station during the elevator crisis deals a severe blow to plans to carry humanity to a new home aboard starships.'}),
    story('orbit','TEST',
      {topic:'移山计划',heading:'地月试验机先后点火',body:'月面试燃成功后，加蓬的行星发动机一号试验机也成功点火。观测结果显示，地球产生了微小的角位移。'},
      {topic:'Moving Mountain',heading:'Test engines fire on the Moon and Earth',body:'After the lunar test, engineers fired the first prototype in Gabon. Instruments detected a tiny shift in Earth’s rotation.'}),
    story('orbit','2058',
      {topic:'2058 · 月球危机',heading:'月球偏离轨道逼近地球',body:'月面发动机过载，月球偏离轨道，逐渐逼近地球。联合政府正争分夺秒，设法避免地月相撞。'},
      {topic:'2058 · Lunar crisis',heading:'Moon drifts toward Earth',body:'An overload in the lunar engines has pushed the Moon off course. The UEG is racing to prevent a collision.'}),
    story('map','03',
      {topic:'全球通信',heading:'三地抢修根服务器',body:'北京、东京和杜勒斯的抢修人员正设法恢复互联网。各地行星发动机等待网络重新连接。'},
      {topic:'Communications',heading:'Three teams race to reconnect Earth',body:'Crews in Beijing, Tokyo and Dulles are trying to restore internet access. Planetary engines around the world are waiting.'}),
    story('network','T − 0',
      {topic:'联合政府 · 飞控中心',heading:'周喆直坚持按时点火',body:'杜勒斯、东京的根服务器均已上线，北京仍未回传联网确认。周喆直坚持倒计时结束就点火。'},
      {topic:'UEG · Mission control',heading:'Zhou stands by the ignition time',body:'Dulles and Tokyo are online. Beijing has yet to confirm, but Zhou Zhezhi insists the engines must fire at zero.'}),
    story('map','SYNC',
      {topic:'2058 · 点火回报',heading:'行星发动机同步启动',body:'北京根服务器恢复连接，三地网络接通。全球七千台行星发动机接入网络，同步点火，推动地球躲避月球碎片。'},
      {topic:'2058 · Ignition',heading:'Planetary engines fire in unison',body:'Beijing is back online. With all three nodes connected, 7,000 engines ignite together to steer Earth clear of lunar debris.'}),
    story('map','373',
      {topic:'2075 · 木星危机',heading:'多地发动机停机求援',body:'木星引力引发地震，地表多处发动机停机。救援队征用韩子昂的 373 号运载车，准备向杭州运送火石。'},
      {topic:'2075 · Jupiter crisis',heading:'Engines fail as quakes hit Earth',body:'Jupiter’s pull has triggered earthquakes. Rescuers commandeer Han Zi’ang’s transporter No. 373 to take a reactor core to Hangzhou.'}),
    story('wave','SOS',
      {topic:'苏拉威西 · 地面广播',heading:'多国救援队重返现场',body:'韩朵朵通过全球广播求援。多国救援人员赶回苏拉威西三号转向发动机，合力推回撞针，尝试点燃木星大气。'},
      {topic:'Sulawesi · Broadcast',heading:'Rescue crews turn back',body:'Answering Han Duoduo’s appeal, crews return to Steering Engine No. 3 to push the firing pin into place and ignite Jupiter’s atmosphere.'}),
    story('orbit','2075',
      {topic:'2075 · 领航员号',heading:'刘培强用空间站接力',body:'苏拉威西的火焰距离引爆点还差约五千公里。刘培强分离休眠舱，驾驶空间站冲向火焰，用剩余燃料补上最后一段距离。'},
      {topic:'2075 · Navigator',heading:'Liu Peiqiang bridges the gap',body:'The plume falls 5,000 km short. Liu releases the hibernation module and flies the station into the flame, using its remaining fuel.'})
  ]},
  compute:{get name(){return t('技术简报','Tech Briefs')},code:'QCL',seconds:18,stories:[
    story('network','550C',
      {topic:'550 系列 · 月面作业',heading:'550C 接管月面自动施工',body:'坎帕努斯联合实验基地的 550C 协调采矿设备、机械臂和机械狗，共同建造逐月发动机。'},
      {topic:'550 Series · Lunar operations',heading:'550C takes charge on the Moon',body:'At Campanus Joint Research Base, the 550C coordinates mining rigs, robotic arms and robot dogs to build a lunar engine.'}),
    story('card','ID × 2',
      {topic:'设备档案 · 存储',heading:'父女的两张数字生命卡',body:'图恒宇的卡采用蓝色金属外壳，图丫丫的卡是红色塑料。两张卡顶部都有一对兔耳般的突出结构。'},
      {topic:'Hardware · Storage',heading:'Two cards for a father and daughter',body:'Tu Hengyu’s digital life card is blue metal. Yaya’s is red plastic. Both have two little tabs at the top, like rabbit ears.'}),
    story('orbit','550W',
      {topic:'智能量子计算机重点实验室',heading:'550W 将管理领航员号',body:'新机型的核心任务是管理领航员国际空间站，支持航天员选拔和在轨运行。'},
      {topic:'Quantum Computing Lab',heading:'550W to manage the Navigator',body:'The new computer will oversee the Navigator International Space Station, from astronaut selection to operations in orbit.'}),
    story('wave','TOF',
      {topic:'传感器组',heading:'主机如何感知距离',body:'550W 的单眼采用激光雷达设定。以脉冲测距为例，光速乘以往返时间再除以二，就得到目标距离。'},
      {topic:'Sensors',heading:'How the 550W measures distance',body:'The 550W’s single eye uses lidar. With a pulsed laser, range equals the speed of light times half the round-trip travel time.'}),
    story('network','I / O',
      {topic:'感知系统',heading:'联网设备扩展主机视野',body:'摄像机、拾音器和其他传感器接入后，550W 能从不同位置同时观察目标，记录声音与动作。'},
      {topic:'Perception',heading:'A wider view through the network',body:'Networked cameras, microphones and other sensors let the 550W observe movement and record sound from several places at once.'}),
    story('room','550W',
      {topic:'航天员选拔',heading:'刘培强接受计算机面试',body:'领航员号选拔现场，550W 在面试中调出了刘培强的家庭资料。家人的地下城名额成了谈话焦点。'},
      {topic:'Astronaut selection',heading:'A computer interviews Liu Peiqiang',body:'The 550W retrieves Liu’s family records during his Navigator interview. The conversation turns to places for his family underground.'}),
    story('map','SYNC',
      {topic:'网络工程',heading:'专网未成，抢修互联网',body:'发动机专网尚未建成。抢修队要借助既有光纤恢复互联网，让 550W 能够向各地发动机统一发送点火指令。'},
      {topic:'Network engineering',heading:'Repair crews turn to the internet',body:'With the dedicated network unfinished, crews must restore existing fiber links so the 550W can send a single ignition order worldwide.'}),
    story('room','KEY',
      {topic:'根服务器 · 北京',heading:'水下机房等待输入密钥',body:'重启北京根服务器需要输入密钥。机房里的倒计时仍在继续，数字房间里的父女也在争分夺秒。'},
      {topic:'Beijing · Root server',heading:'One last key beneath the water',body:'The Beijing server needs a key to restart. As time runs out underwater, a father and daughter race the same clock in a digital room.'}),
    story('network','MOSS',
      {topic:'空间站 · 智能系统',heading:'从 550W 到 MOSS',body:'领航员号的智能系统向刘培强介绍了自己的名字。把机型编号倒过来看，便能读出 MOSS。'},
      {topic:'Station intelligence',heading:'From 550W to MOSS',body:'The station computer introduces itself to Liu Peiqiang. Turn its model number upside down and it reads MOSS.'}),
    story('wave','CREW',
      {topic:'领航员号 · 在轨值守',heading:'航天员轮换进入休眠舱',body:'空间站采用轮班值守。航天员进入休眠期间，智能系统继续监测地球航线和舱内设备。'},
      {topic:'Navigator · Orbital duty',heading:'Crew rotate through hibernation',body:'Astronauts take turns on watch. While they sleep, the station computer monitors Earth’s course and equipment on board.'}),
    story('orbit','SEED',
      {topic:'2075 · 空间站',heading:'火种计划接管航线',body:'在联合政府授权下，MOSS 启动火种计划。按原案，空间站将携带人类受精卵、农作物种子、动植物 DNA 图谱和文明资料远航。'},
      {topic:'2075 · Space station',heading:'Project Helios takes control',body:'With UEG approval, MOSS prepares to carry human embryos, seeds, animal and plant DNA records and a cultural archive into space.'}),
    story('wave','17 Y',
      {topic:'通信记录 · 天地链路',heading:'空间站接通最后一通电话',body:'刘培强从领航员号接通地面的刘启。十七年等待之后，父亲让儿子抬头看向天空。'},
      {topic:'Earth–orbit link',heading:'One last call home',body:'Liu Peiqiang reaches his son on Earth from the Navigator. After seventeen years of waiting, he asks Liu Qi to look up at the sky.'})
  ]}
};

// Precompute the two playlists so the render loop reuses stable entries.
const entries=channel=>channel.stories.map(story=>({channel,story}));
const pillar=entries(channels.orbit);
const news=entries(channels.links),briefs=entries(channels.compute);
const cycle=channels.links.seconds+channels.compute.seconds;
export function onAir(screen,seconds){
  if(screen==='orbit'){
    const slot=Math.floor((seconds+channels.orbit.offset)/channels.orbit.seconds);
    return pillar[slot%pillar.length];
  }
  const playlist=seconds%cycle<channels.links.seconds?news:briefs;
  return playlist[Math.floor(seconds/cycle)%playlist.length];
}
