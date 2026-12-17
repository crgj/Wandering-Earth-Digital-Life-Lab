import {bilingual,t} from './locale.js';

// Fictional dispatches for the memorial. Spaces mark line breaks on the narrow pillar.
function story(topic,heading,body,diagram,readout,enTopic,enHeading,enBody){
  return bilingual(
    {topic,lines:heading.split(' '),headline:heading.replaceAll(' ',''),body,diagram,readout},
    {topic:enTopic,lines:enHeading.split('/'),headline:enHeading.replaceAll('/',' '),body:enBody}
  );
}

export const channels={
  orbit:{get name(){return t('所内快讯','Lab News')},code:'IDLC',seconds:12,offset:2,stories:[
    story('2032 · 北京','数字生命 研究所成立','约二十名研究员在北京会合。神经科学家与人工智能研究者将共同探索人的意识能否在计算机中延续。','network','2032',
      '2032 · Beijing','The lab/opens','Some twenty researchers meet in Beijing. Can human consciousness live on in a computer?'),
    story('采集室','研究组试用 头戴接口','采集室披露新设备。研究人员将传感器布置在头部外侧，隔着头皮记录脑活动。','wave','BCI',
      'Acquisition','A wearable/interface','The team is testing a headset that uses sensors to record brain activity through the scalp.'),
    story('实验记录','图丫丫完成 意识备份','车祸后，图丫丫从医院被送到研究所。研究人员在她生命垂危时完成数字备份，红色的数字生命卡保存了这份数据。','card','YAYA',
      'Lab notes','A backup/for Yaya','After the crash, Tu Yaya was rushed to the lab. With little time left, the team saved her mind on a red card.'),
    story('计算室','丫丫每次 只有两分钟','图恒宇再次启动模拟环境。受 550A 算力限制，丫丫的数字生命每次只能维持约两分钟。','wave','120 S',
      'Computing','Just two/minutes','Tu Hengyu restarts the simulation. On the 550A, his daughter’s digital life lasts just two minutes at a time.'),
    story('环境组','数字房间 复原童年','数字房间里有两张床、两道门和一张小书桌。丫丫熟悉的物件清晰可见，墙上的部分照片却模糊了。','room','ROOM',
      'Environment','A room/remembered','Two beds, two doors and a little desk. Yaya’s belongings are clear, but some photographs on the wall are blurred.'),
    story('伦理讨论','重启以后 她还记得吗','丫丫反复向父亲提起同一道题。如果一段数字生命只能维持两分钟，它能积累新记忆吗？','network','MEM',
      'Ethics','Will she/remember?','Yaya keeps asking her father about the same problem. Can a mind form new memories in just two minutes?'),
    story('2041 · 通告','数字生命 计划遭禁','《禁止生命数字化条例》出台，北京研究所的数字生命项目停止。参与者可以自行决定保留还是销毁个人备份。','card','2041',
      '2041 · Notice','Digital life/banned','A new ban ends the Beijing project. Each participant may keep or destroy their own backup.'),
    story('人员调动','团队转向 量子计算','原项目部分成员参与组建智能量子计算机重点实验室。团队将把计算能力用于大规模工程建设。','network','550',
      'Personnel','A quantum/shift','Some staff have helped set up a quantum computing lab to support engineering projects on a planetary scale.'),
    story('2058 · 机房','红色生命卡 接入主机','图恒宇将女儿的数字生命卡接入 550W。他希望这一次，丫丫能从童年一直走到老年。','card','550W',
      '2058 · Server room','The red/card','Tu Hengyu connects his daughter’s card to the 550W. He hopes that this time Yaya will live to grow old.'),
    story('2058 · 北京','先遣一队 潜入旧址','马兆和图恒宇随先遣队潜入被水淹没的北京互联网中心，争取在点火前重启北京根服务器。','map','BJ',
      '2058 · Beijing','Into the/flood','Ma Zhao and Tu Hengyu dive into Beijing’s flooded internet center to restart its root server before ignition.'),
    story('抢修现场','水涌入机房 马兆遇险','马兆的腿被卡住，无法脱身。他把最后一组密码交给图恒宇，让他继续完成北京节点的重启任务。','wave','SOS',
      'Recovery team','Ma Zhao/trapped','Water floods the server room. With his leg pinned, Ma Zhao gives Tu Hengyu the last code to finish the restart.'),
    story('验证记录','图恒宇回到 数字房间','丫丫记住了密码。在数字房间里，来自 2037 年备份的图恒宇和女儿一起完成了北京节点的密钥输入。','room','LINK',
      'Verification','Back in/her room','Yaya remembers the code. In the digital room, she and the 2037 backup of her father enter the Beijing key together.')
  ]},
  links:{get name(){return t('联合政府新闻','UEG News')},code:'UEG',seconds:15,stories:[
    story('联合政府 · 行星工程','移山计划公布发动机布局','按移山计划，地表将建造一万座行星发动机，推动地球离开太阳系，前往约 4.2 光年外的半人马座α星系。','map','10 000',
      'UEG · Engineering','Moving Mountain unveils the engine plan','Ten thousand planetary engines will propel Earth out of the solar system toward Alpha Centauri, some 4.2 light-years away.'),
    story('月面工程','三座逐月发动机列入计划','工程人员计划在月面建造三座发动机，将月球推离原有轨道，为地球启程创造条件。','orbit','LUNA',
      'Lunar engineering','Three engines planned for the Moon','Engineers plan to move the Moon out of its orbit with three lunar engines, clearing the way for Earth’s departure.'),
    story('2044 · 加蓬','太空电梯基地遭袭','加蓬基地上空出现失控的无人机群。正在当地训练的刘培强和韩朵朵卷入了这场危机。','wave','2044',
      '2044 · Gabon','Space elevator base under attack','Drones have gone out of control over the Gabon base. Astronaut cadets Liu Peiqiang and Han Duoduo are caught in the attack.'),
    story('轨道快讯','方舟号空间站坠落','方舟号空间站在太空电梯危机中坠毁。计划用星际飞船运送人类前往新家园的方舟计划遭受重创。','orbit','ARK',
      'Orbital bulletin','Ark station falls to Earth','The loss of the Ark station during the elevator crisis deals a severe blow to plans to carry humanity to a new home aboard starships.'),
    story('移山计划','地月试验机先后点火','月面试燃成功后，加蓬的行星发动机一号试验机也成功点火。观测结果显示，地球产生了微小的角位移。','orbit','TEST',
      'Moving Mountain','Test engines fire on the Moon and Earth','After the lunar test, engineers fired the first prototype in Gabon. Instruments detected a tiny shift in Earth’s rotation.'),
    story('2058 · 月球危机','月球偏离轨道逼近地球','月面发动机过载，月球偏离轨道，逐渐逼近地球。联合政府正争分夺秒，设法避免地月相撞。','orbit','2058',
      '2058 · Lunar crisis','Moon drifts toward Earth','An overload in the lunar engines has pushed the Moon off course. The UEG is racing to prevent a collision.'),
    story('全球通信','三地抢修根服务器','北京、东京和杜勒斯的抢修人员正设法恢复互联网。各地行星发动机等待网络重新连接。','map','03',
      'Communications','Three teams race to reconnect Earth','Crews in Beijing, Tokyo and Dulles are trying to restore internet access. Planetary engines around the world are waiting.'),
    story('联合政府 · 飞控中心','周喆直坚持按时点火','杜勒斯、东京的根服务器均已上线，北京仍未回传联网确认。周喆直坚持倒计时结束就点火。','network','T − 0',
      'UEG · Mission control','Zhou stands by the ignition time','Dulles and Tokyo are online. Beijing has yet to confirm, but Zhou Zhezhi insists the engines must fire at zero.'),
    story('2058 · 点火回报','行星发动机同步启动','北京根服务器恢复连接，三地网络接通。全球七千台行星发动机接入网络，同步点火，推动地球躲避月球碎片。','map','SYNC',
      '2058 · Ignition','Planetary engines fire in unison','Beijing is back online. With all three nodes connected, 7,000 engines ignite together to steer Earth clear of lunar debris.'),
    story('2075 · 木星危机','多地发动机停机求援','木星引力引发地震，地表多处发动机停机。救援队征用韩子昂的 373 号运载车，准备向杭州运送火石。','map','373',
      '2075 · Jupiter crisis','Engines fail as quakes hit Earth','Jupiter’s pull has triggered earthquakes. Rescuers commandeer Han Zi’ang’s transporter No. 373 to take a reactor core to Hangzhou.'),
    story('苏拉威西 · 地面广播','多国救援队重返现场','韩朵朵通过全球广播求援。多国救援人员赶回苏拉威西三号转向发动机，合力推回撞针，尝试点燃木星大气。','wave','SOS',
      'Sulawesi · Broadcast','Rescue crews turn back','Answering Han Duoduo’s appeal, crews return to Steering Engine No. 3 to push the firing pin into place and ignite Jupiter’s atmosphere.'),
    story('2075 · 领航员号','刘培强用空间站接力','苏拉威西的火焰距离引爆点还差约五千公里。刘培强分离休眠舱，驾驶空间站冲向火焰，用剩余燃料补上最后一段距离。','orbit','2075',
      '2075 · Navigator','Liu Peiqiang bridges the gap','The plume falls 5,000 km short. Liu releases the hibernation module and flies the station into the flame, using its remaining fuel.')
  ]},
  compute:{get name(){return t('技术简报','Tech Briefs')},code:'QCL',seconds:18,stories:[
    story('550 系列 · 月面作业','550C 接管月面自动施工','坎帕努斯联合实验基地的 550C 协调采矿设备、机械臂和机械狗，共同建造逐月发动机。','network','550C',
      '550 Series · Lunar operations','550C takes charge on the Moon','At Campanus Joint Research Base, the 550C coordinates mining rigs, robotic arms and robot dogs to build a lunar engine.'),
    story('设备档案 · 存储','父女的两张数字生命卡','图恒宇的卡采用蓝色金属外壳，图丫丫的卡是红色塑料。两张卡顶部都有一对兔耳般的突出结构。','card','ID × 2',
      'Hardware · Storage','Two cards for a father and daughter','Tu Hengyu’s digital life card is blue metal. Yaya’s is red plastic. Both have two little tabs at the top, like rabbit ears.'),
    story('智能量子计算机重点实验室','550W 将管理领航员号','新机型的核心任务是管理领航员国际空间站，支持航天员选拔和在轨运行。','orbit','550W',
      'Quantum Computing Lab','550W to manage the Navigator','The new computer will oversee the Navigator International Space Station, from astronaut selection to operations in orbit.'),
    story('传感器组','主机如何感知距离','550W 的单眼采用激光雷达设定。以脉冲测距为例，光速乘以往返时间再除以二，就得到目标距离。','wave','TOF',
      'Sensors','How the 550W measures distance','The 550W’s single eye uses lidar. With a pulsed laser, range equals the speed of light times half the round-trip travel time.'),
    story('感知系统','联网设备扩展主机视野','摄像机、拾音器和其他传感器接入后，550W 能从不同位置同时观察目标，记录声音与动作。','network','I / O',
      'Perception','A wider view through the network','Networked cameras, microphones and other sensors let the 550W observe movement and record sound from several places at once.'),
    story('航天员选拔','刘培强接受计算机面试','领航员号选拔现场，550W 在面试中调出了刘培强的家庭资料。家人的地下城名额成了谈话焦点。','room','550W',
      'Astronaut selection','A computer interviews Liu Peiqiang','The 550W retrieves Liu’s family records during his Navigator interview. The conversation turns to places for his family underground.'),
    story('网络工程','专网未成，抢修互联网','发动机专网尚未建成。抢修队要借助既有光纤恢复互联网，让 550W 能够向各地发动机统一发送点火指令。','map','SYNC',
      'Network engineering','Repair crews turn to the internet','With the dedicated network unfinished, crews must restore existing fiber links so the 550W can send a single ignition order worldwide.'),
    story('根服务器 · 北京','水下机房等待输入密钥','重启北京根服务器需要输入密钥。机房里的倒计时仍在继续，数字房间里的父女也在争分夺秒。','room','KEY',
      'Beijing · Root server','One last key beneath the water','The Beijing server needs a key to restart. As time runs out underwater, a father and daughter race the same clock in a digital room.'),
    story('空间站 · 智能系统','从 550W 到 MOSS','领航员号的智能系统向刘培强介绍了自己的名字。把机型编号倒过来看，便能读出 MOSS。','network','MOSS',
      'Station intelligence','From 550W to MOSS','The station computer introduces itself to Liu Peiqiang. Turn its model number upside down and it reads MOSS.'),
    story('领航员号 · 在轨值守','航天员轮换进入休眠舱','空间站采用轮班值守。航天员进入休眠期间，智能系统继续监测地球航线和舱内设备。','wave','CREW',
      'Navigator · Orbital duty','Crew rotate through hibernation','Astronauts take turns on watch. While they sleep, the station computer monitors Earth’s course and equipment on board.'),
    story('2075 · 空间站','火种计划接管航线','在联合政府授权下，MOSS 启动火种计划。按原案，空间站将携带人类受精卵、农作物种子、动植物 DNA 图谱和文明资料远航。','orbit','SEED',
      '2075 · Space station','Project Helios takes control','With UEG approval, MOSS prepares to carry human embryos, seeds, animal and plant DNA records and a cultural archive into space.'),
    story('通信记录 · 天地链路','空间站接通最后一通电话','刘培强从领航员号接通地面的刘启。十七年等待之后，父亲让儿子抬头看向天空。','wave','17 Y',
      'Earth–orbit link','One last call home','Liu Peiqiang reaches his son on Earth from the Navigator. After seventeen years of waiting, he asks Liu Qi to look up at the sky.')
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
