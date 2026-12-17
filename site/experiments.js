import {bilingual} from './locale.js';

// The journal is local. Reference pages open only if the reader follows a link.
const originals=[
  {
    id:'tree',title:'牛顿的苹果',
    date:'1687 年',scientist:'艾萨克·牛顿',topic:'万有引力',
    history:'牛顿在《自然哲学的数学原理》中发表万有引力定律。落果故事来自他的晚年回忆。苹果砸中研究员的头，是中庭加的小玩笑。',
    principle:'地球和苹果相互吸引。把苹果视作质点。M 和 m 分别是地球和苹果的质量，r 是苹果到地心的距离，G 是引力常数。下式给出引力和引力加速度的大小。地球近似球对称时，把苹果到地心的距离增至两倍，引力就降到四分之一。',
    equation:String.raw`F = G\frac{Mm}{r^2},\qquad g = \frac{GM}{r^2}`,
    mathLabel:'引力等于引力常数乘两物体质量的乘积，再除以质心间距的平方。重力加速度等于该引力除以苹果质量。',
    description:'看苹果脱离树枝到接触头顶的这段路。落距随枝头摆动而略有变化，约为 2.4 米，和地球半径相比极小，动画用恒定的重力加速度 9.81 m·s⁻² 近似，约 0.70 秒后砸中。',
    sources:[['剑桥大学三一学院','https://www.trin.cam.ac.uk/library/highlights/'],['英国皇家学会','https://royalsociety.org/news/2010/apple-tree-gravity/'],['引力定律','https://openstax.org/books/university-physics-volume-1/pages/13-1-newtons-law-of-universal-gravitation']]
  },
  {
    id:'grass',title:'薛定谔的猫',
    date:'1935 年',scientist:'埃尔温·薛定谔',topic:'量子叠加与纠缠',
    history:'薛定谔设计了一个思想实验。他设想一小时内发生衰变的概率为一半，装置根据是否检测到衰变决定猫的生死，把微观事件放大到肉眼可见的尺度。宏观世界为什么呈现确定的结果？',
    principle:'理想模型中，原子核和猫形成纠缠态。0 和 1 分别表示未衰变和已衰变，A 和 D 分别表示猫存活和死亡。α、β 是两条分支的复概率幅，模平方给出对应结果的概率。叠加态还保留相对相位，原则上可以通过联合干涉实验与经典随机混合区分。',
    equation:String.raw`\begin{gathered} \ket{\Psi}=\alpha\ket{0,\mathrm{A}}+\beta\ket{1,\mathrm{D}} \\[4pt] \lvert\alpha\rvert^2+\lvert\beta\rvert^2=1 \end{gathered}`,
    mathLabel:'总态是未衰变且猫存活与已衰变且猫死亡两种联合态的叠加，概率幅分别为阿尔法和贝塔，二者的模平方之和为一。',
    description:'开箱时，奶牛猫有一半机会探头，一半机会打盹。程序用经典随机数选姿态。重复开箱只能统计频率，无法凭频率证明量子叠加。',
    sources:[['薛定谔原文英译 · 第 5 节','https://materias.df.uba.ar/f4Aa2012c2/files/2012/08/Schrod_cat.pdf#page=8'],['MIT 量子物理史讲义','https://ocw.mit.edu/courses/sts-042-einstein-oppenheimer-feynman-physics-in-the-20th-century-fall-2020/mitsts_042j_f20_lec12.pdf#page=9'],['诺贝尔物理学奖演讲','https://www.nobelprize.org/uploads/2018/06/wineland-lecture_slides.pdf#page=5']]
  },
  {
    id:'screen',title:'麦克斯韦的小妖',
    date:'1867 年 12 月 11 日',scientist:'詹姆斯·克拉克·麦克斯韦',topic:'信息与热力学第二定律',
    history:'麦克斯韦在给彼得·格思里·泰特的信中设想，一位能看清分子运动的观察者，只靠开关一道小门，能否让原本等温的两腔气体产生温差？开尔文后来把这个观察者称作“小妖”。',
    principle:'小妖要循环工作，还得处理分选记录。1961 年，罗尔夫·兰道尔给出信息擦除的热力学下限。在绝对温度 T 的热浴中，若存储器两态对称、出现概率相等且没有可用的关联信息，每把一个未知比特可靠复位到指定值，平均向热浴释放的热量就有一个下限。式中的常数为玻尔兹曼常数。',
    equation:String.raw`\begin{gathered} \langle Q\rangle \geq k_{\mathrm B}T\ln 2 \\[4pt] Q_{\min}(300\,\mathrm K)\approx 2.87\times10^{-21}\,\mathrm J \end{gathered}`,
    mathLabel:'每擦除一个等概率比特，平均释热量至少为玻尔兹曼常数乘绝对温度乘二的自然对数。在三百开尔文下，下限约为二点八七乘十的负二十一次方焦耳。',
    description:'屏幕把 36 个分子按速度分开，门只允许蓝色慢分子从右向左通过、橙色快分子从左向右通过。两侧最初各有 9 快、9 慢。这里只模拟分选过程，不能从动画测出温差或放热量。把控制器和环境也计入，整个循环仍满足热力学第二定律。',
    sources:[['麦克斯韦基金会 · 书信','https://www.clerkmaxwellfoundation.org/Maxwell_and_TaitSMC24_1_2002.pdf#page=7'],['Physics Today','https://physicstoday.aip.org/features/information-from-maxwells-demon-to-landauers-eraser'],['兰道尔 1961 年论文','https://sites.pitt.edu/~jdnorton/lectures/Rotman_Summer_School_2013/thermo_computing_docs/Landauer_1961.pdf#page=5'],['NIST · 玻尔兹曼常数','https://physics.nist.gov/cuu/Constants/Value/k.html']]
  },
  {
    id:'staff',title:'亥姆霍兹的能量守恒',
    date:'1847 年 7 月 23 日',scientist:'赫尔曼·冯·亥姆霍兹',topic:'动能与重力势能',
    history:'亥姆霍兹在柏林物理学会作《论力的守恒》报告。他用统一的能量收支来讨论机械运动、热和其他物理现象。这里的“力”对应今天所说的能量。',
    principle:'从喷气停止到双脚着地前，忽略空气阻力，只考虑竖直运动。上升时竖直动能减小，重力势能等量增加。最高点的竖直速度降为零。下落时，势能又转回动能。触地后，部分机械能转化为内能和声能。',
    equation:String.raw`\begin{gathered} E_{\mathrm{mech}}=\frac{1}{2}mv^2+mgh=\mathrm{const.}\\[5pt] \Delta h=\frac{v_0^2}{2g} \end{gathered}`,
    mathLabel:'停喷后，动能和重力势能之和保持不变。额外上升高度等于停喷时竖直速度的平方除以两倍重力加速度。',
    description:'研究员起跳 0.14 秒后停止喷气，靴底的余光随后消退。停喷时竖直速度为 3.78 m·s⁻¹。即使推力消失，他还会再升高约 0.73 米。把停喷速度提高到两倍，之后的上升高度就会变成四倍。',
    sources:[['1847 年报告','https://repositum.tuwien.at/handle/20.500.12708/223063'],['斯坦福哲学百科全书','https://plato.stanford.edu/entries/hermann-helmholtz/'],['机械能守恒','https://openstax.org/books/university-physics-volume-1/pages/8-3-conservation-of-energy']]
  },
  {
    id:'injector',title:'伽利略的落体',
    date:'1638 年',scientist:'伽利略·伽利莱',topic:'自由落体与匀加速运动',
    history:'伽利略在《关于两门新科学的谈话和数学证明》中讨论了加速运动。他借助斜面让运动变慢，从而能比较不同时间内走过的距离。',
    principle:'从静止释放、重力场均匀且忽略空气阻力时，竖直位移 h 与时间 t 的平方成正比。不同质量的物体具有相同的加速度 g。同一高度落下时，两球同时触台。落距加倍，落下时间只变为原来的约 1.414 倍。',
    equation:String.raw`h=\frac{1}{2}gt^2,\qquad t=\sqrt{\frac{2h}{g}}`,
    mathLabel:'从静止开始的落距等于二分之一乘重力加速度乘时间的平方。下落时间等于两倍落距除以重力加速度后的平方根。',
    description:'两球只设置了不同的半径，程序未指定质量。它们的球心高度不同，下沿到台面的距离同为 14.792 米。取重力加速度为 9.81 m·s⁻²，约 1.74 秒后同时触台。之后的弹跳和滚动由碰撞与阻力决定。',
    sources:[['伽利略博物馆','https://www2.museogalileo.it/en/library-and-research-institute/projects/meet-galileo/38-works/470-discorsi-e-dimostrazioni-matematiche-intorno-a-due-nuove-scienze-1638.html'],['NASA · 无空气阻力的自由落体','https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/free-fall-without-air-resistance/']]
  },
  {
    id:'wall',title:'托马斯·杨的双缝',
    date:'1801 年、1803 年',scientist:'托马斯·杨',topic:'波的相干叠加',
    history:'1801 年，托马斯·杨在英国皇家学会报告光的干涉原理。1803 年，他又报告了窄纸片实验，光绕过纸片两边后形成明暗条纹。第二篇报告发表于 1804 年。',
    principle:'设两个相干光源同频、同相发出光波，光波到达观察点时偏振相同、振幅相等。它们到墙上一点的路程差为 Δr，波长为 λ。振幅先叠加，再取模平方得到光强 I。路程差等于整倍波长时最亮，等于半波长的奇数倍时最暗。',
    equation:String.raw`\frac{I}{I_{\max}}=\cos^2\!\left(\frac{\pi\,\Delta r}{\lambda}\right)`,
    mathLabel:'相对光强等于相位差一半的余弦平方。相位差等于二乘圆周率乘路程差，再除以波长。',
    description:'程序把两道灯缝的中心近似为相隔 0.86 米的两个点源，用 0.214 米的示意波长计算条纹，忽略有限缝宽的衍射。沿两缝中垂线，两条路一样长，因此中央总有一道亮纹。',
    sources:[['皇家学会 · 1801 年','https://makingscience.royalsociety.org/items/l-and-p_11_172'],['皇家学会 · 1803 年','https://makingscience.royalsociety.org/items/l-and-p_12_60'],['伊利诺伊大学 · 干涉推导','https://courses.physics.illinois.edu/phys214/sp2012/Lectures/Lect02.pdf#page=14']]
  },
  {
    id:'hoist',title:'阿基米德的杠杆',
    date:'公元前 3 世纪',scientist:'叙拉古的阿基米德',topic:'力矩平衡与做功',
    history:'阿基米德在《论平面图形的平衡》第一卷第六、七命题中说明，杠杆平衡时，两端重物的重量与各自到支点的距离成反比。',
    principle:'力矩等于力 F 乘以支点到力作用线的垂直距离 d。忽略吊臂自重和摩擦，两侧力矩大小相等、方向相反时，角加速度为零。平衡能减小维持姿态所需的驱动力矩，提升货物仍需输入能量。',
    equation:String.raw`\begin{gathered} F_1d_1=F_2d_2 \\[4pt] \Delta E_{\mathrm p}=mg\,\Delta h \end{gathered}`,
    mathLabel:'两侧的力分别乘以对应力臂，乘积相等。重力势能的变化等于质量乘重力加速度再乘高度差。',
    description:'配重 500 千克、力臂 2 米，货箱 1,000 千克、力臂 1 米。吊臂水平、货箱静悬时，两侧力矩大小均为 9,810 N·m。调平和卷扬使货箱从一楼升到四楼，净升高 12.6 米，重力势能增加约 124 kJ。此数值只计货箱的势能变化。落稳后再点可送回。',
    sources:[['纽约大学杠杆定律','https://math.nyu.edu/Archimedes/Lever/LeverLaw.html'],['圣安德鲁斯大学传记','https://mathshistory.st-andrews.ac.uk/Biographies/Archimedes/']]
  }
];

const english={
  tree:{
    title:'Newton’s apple',date:'1687',scientist:'Isaac Newton',topic:'Universal gravitation',
    history:'Newton published his law of universal gravitation in the Principia. The story of the falling apple comes from his later recollections. The researcher getting hit on the head is a joke we added.',
    principle:'Earth and the apple attract each other. Treat the apple as a point mass. M and m are the masses of Earth and the apple, r is the distance to Earth’s center and G is the gravitational constant. For a nearly spherical Earth, doubling that distance reduces the force to a quarter.',
    mathLabel:'The force is G times the product of the masses divided by the distance squared. Divide by the apple’s mass to get its acceleration.',
    description:'The swaying branch changes the drop slightly. Over about 2.4 m, a tiny distance compared with Earth’s radius, the animation uses a constant acceleration of 9.81 m/s². The apple reaches the researcher in about 0.70 seconds.',
    sources:['Trinity College, Cambridge','Royal Society','Law of universal gravitation']
  },
  grass:{
    title:'Schrödinger’s cat',date:'1935',scientist:'Erwin Schrödinger',topic:'Superposition and entanglement',
    history:'Imagine a nucleus with a one-in-two chance of decaying within an hour. A detector links the fate of a cat to that microscopic event. Schrödinger’s thought experiment asks why we see a definite outcome in the world around us.',
    principle:'In an ideal model, the nucleus and cat are entangled. The numbers 0 and 1 denote no decay and decay, and A and D denote a living and a dead cat. Squaring the magnitudes of the complex amplitudes α and β gives the outcome probabilities. A superposition retains relative phase, which a joint interference experiment could in principle distinguish from a classical mixture.',
    mathLabel:'The two joint states, no decay with a live cat and decay with a dead cat, have amplitudes alpha and beta. Their squared magnitudes sum to one.',
    description:'A classical random draw gives our cat equal chances of peeking out or napping. Repeated trials measure those frequencies. Frequencies alone cannot demonstrate superposition.',
    sources:['Schrödinger, section 5','MIT · History of quantum physics','Nobel lecture']
  },
  screen:{
    title:'Maxwell’s demon',date:'11 December 1867',scientist:'James Clerk Maxwell',topic:'Information and the second law',
    history:'In a letter to Peter Guthrie Tait, Maxwell imagined an observer who could see individual molecules. Could it create a temperature difference between two chambers of gas simply by opening and closing a small door? Kelvin later called this observer a demon.',
    principle:'To work in cycles, the demon must manage its records. In 1961 Rolf Landauer described the thermodynamic cost of erasure. Consider a symmetric memory in a heat bath at absolute temperature T. If both states are equally likely and no usable correlations exist, reliably resetting one unknown bit releases at least the following average heat. The constant is Boltzmann’s constant.',
    mathLabel:'Average heat per erased bit is at least Boltzmann’s constant times T times the natural logarithm of two. At 300 kelvin this is about 2.87 times ten to the minus 21 joules.',
    description:'Each side starts with nine fast and nine slow molecules. The gate lets slow blue molecules travel left and fast orange ones travel right. This illustrates sorting. The animation cannot measure temperature or heat. Include the controller and its environment and the full cycle obeys the second law.',
    sources:['Maxwell Foundation · Letters','Physics Today','Landauer’s 1961 paper','NIST · Boltzmann constant']
  },
  staff:{
    title:'Helmholtz and energy',date:'23 July 1847',scientist:'Hermann von Helmholtz',topic:'Kinetic and potential energy',
    history:'In his address On the Conservation of Force to the Physical Society of Berlin, Helmholtz used a common energy balance for motion, heat and other phenomena. His word “force” here corresponds to what we now call energy.',
    principle:'Follow the vertical motion from engine cutoff to landing and neglect air resistance. As the researcher rises, kinetic energy turns into gravitational potential energy. Vertical speed reaches zero at the top. On the way down, the exchange reverses. On impact, some mechanical energy becomes internal energy and sound.',
    mathLabel:'After cutoff, the sum of kinetic and gravitational potential energy is constant. The additional rise is the vertical cutoff speed squared divided by twice the gravitational acceleration.',
    description:'Thrust stops 0.14 seconds after takeoff. The boots still glow briefly. With a vertical speed of 3.78 m/s at cutoff, the researcher rises another 0.73 m. Doubling that speed would quadruple the remaining rise.',
    sources:['1847 address','Stanford Encyclopedia of Philosophy','Conservation of mechanical energy']
  },
  injector:{
    title:'Galileo’s free fall',date:'1638',scientist:'Galileo Galilei',topic:'Free fall and constant acceleration',
    history:'Galileo explored accelerated motion in Two New Sciences. Inclined planes slowed the motion enough for him to compare distances traveled over different time intervals.',
    principle:'Released from rest in a uniform gravitational field without air resistance, an object falls a distance proportional to time squared. All masses share the same acceleration g, so two balls dropped from the same height land together. Double the drop and the time grows by a factor of about 1.414.',
    mathLabel:'Distance fallen equals half the acceleration times time squared. Time equals the square root of twice the distance divided by the acceleration.',
    description:'The balls have different radii and no assigned masses. Their centers start at different heights, but both lower edges are 14.792 m above the platform. At 9.81 m/s² they land together after about 1.74 seconds. Collisions and resistance govern the bouncing and rolling that follow.',
    sources:['Museo Galileo','NASA · Free fall without air resistance']
  },
  wall:{
    title:'Young’s double slit',date:'1801 and 1803',scientist:'Thomas Young',topic:'Interference of coherent waves',
    history:'In 1801 Young presented his principle of interference to the Royal Society. In 1803 he described bright and dark bands formed by light passing around the edges of a narrow strip of paper. The second paper appeared in 1804.',
    principle:'Two coherent sources emit in phase at the same frequency. At the wall the waves have the same polarization and amplitude. Their path difference is Δr and the wavelength is λ. Add the amplitudes and square the magnitude to get intensity. Whole wavelengths give bright fringes and odd multiples of half a wavelength give dark ones.',
    mathLabel:'Relative intensity is the squared cosine of half the phase difference. Phase difference is two pi times the path difference divided by wavelength.',
    description:'The two slits act as point sources 0.86 m apart with an illustrative wavelength of 0.214 m. We ignore diffraction from the slit widths. Along the perpendicular bisector the paths are equal, so the central fringe stays bright.',
    sources:['Royal Society · 1801','Royal Society · 1803','University of Illinois · Interference']
  },
  hoist:{
    title:'Archimedes’ lever',date:'3rd century BCE',scientist:'Archimedes of Syracuse',topic:'Torque balance and work',
    history:'In propositions six and seven of Book I of On the Equilibrium of Planes, Archimedes showed that weights balance at distances from the pivot inversely proportional to their weights.',
    principle:'Torque equals force F times the perpendicular distance d from the pivot to the line of action. Ignoring boom weight and friction, equal and opposite torques give zero angular acceleration. Balance reduces the torque needed to hold position. Lifting a load still takes energy.',
    mathLabel:'Multiply each force by its lever arm. The products are equal. The change in gravitational potential energy is mass times gravitational acceleration times the height change.',
    description:'A 500 kg counterweight on a 2 m arm balances a 1,000 kg crate on a 1 m arm. With the beam level and the load still, each torque is 9,810 N·m. The crane lifts the crate 12.6 m from floor one to four. The crate alone gains about 124 kJ in potential energy. Tap again after landing to send it back.',
    sources:['NYU · Law of the lever','University of St Andrews · Biography']
  }
};

export const entries=originals.map(entry=>{
  const en=english[entry.id];
  const sources=entry.sources.map(([,url],i)=>[en.sources[i],url]);
  return bilingual(entry,{...en,sources});
});
