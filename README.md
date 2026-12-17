# Wandering Earth Digital Life Lab

[在线体验 · Open the lab](https://crgj.github.io/Wandering-Earth-Digital-Life-Lab/) · [下载离线运行包 · Download](https://github.com/crgj/Wandering-Earth-Digital-Life-Lab/releases/latest/download/Wandering-Earth-Digital-Life-Lab-Web.zip)

**流浪地球 · 数字生命研究所**

An unofficial Three.js fan project with six interactive Gaussian splat portraits and seven physics experiments. With Node.js 20+ installed, run `node server.mjs` and open [the lab](http://127.0.0.1:8753/). The lab opens in Chinese for Chinese browser locales and in English otherwise. Use the language button to save your choice in this browser. No package install is needed to visit the lab.

本地 Three.js 生命档案站。场景、人物档案和六层中庭为非商业纪念创作。核查记录见[电影档期与计时](docs/上映倒计时.md)、[六份人物资料](docs/人物资料.md)、[研究所和中庭新闻](docs/研究所设定.md)及[七项物理实验](docs/物理学核查.md)。

## 设计来源与致谢 · Design credits

本站的混凝土中庭、从蓝图逐步构建建筑的入场动画，以及从顶部喷口落下并重组成图形的粒子雨，都基于 Brice Deguigne 的 [Bricelab](https://www.bricelab.dev/) 设计。早期参考的是 [WebGPU 的原作展示](https://webgpu.com/showcase/bricelab-webgpu-concrete-atrium/)。本站为《流浪地球》新增了六份可交互的三维高斯人物肖像、人物档案和七项物理实验。

The concrete atrium, the animation that builds it from a blueprint and the overhead shower of particles that form different shapes are based on [Bricelab](https://www.bricelab.dev/) by Brice Deguigne. See the [original showcase](https://webgpu.com/showcase/bricelab-webgpu-concrete-atrium/). This tribute adds six interactive character portraits rendered with 3D Gaussian Splatting, their stories and seven physics experiments.

## 启动

直接打开上方的在线体验链接即可进入。首次访问时，浏览器首选语言为中文（含繁体中文等地区设置）则显示简体中文，其余显示英文。三维中庭左下角和文字版右上角均可切换。手动选择保存在当前浏览器，优先于默认语言。若浏览器禁止本地存储，切换在本次页面内仍然有效。GitHub Pages 自动发布 `main` 分支的 `site/` 目录，更新网页文件后由 [GitHub Actions](https://github.com/crgj/Wandering-Earth-Digital-Life-Lab/actions/workflows/pages.yml) 部署。也可手动运行该工作流。

使用装有 Node.js 20 或更新版本的电脑，在 Windows 下双击 `start.cmd`，或在项目目录运行 `node server.mjs`。打开 [本地中庭](http://127.0.0.1:8753/) 或 [长按进入的蓝图版本](http://127.0.0.1:8753/?blueprint)。也可用 `node server.mjs --port=8754` 指定其他端口。内置服务器提供 Brotli、gzip 传输与 ETag 重验。服务器仅监听本机，关闭启动窗口或按 Ctrl+C 可停止服务。

页面、模型、标志、字体样式和 Three.js 都在 `site/`，运行时无需下载依赖。使用支持 WebGL 2、WebP 与硬件加速的现代浏览器。也可把 `site/` 当作单独的静态网站目录，通过 HTTP 服务访问。

## 交互

- 启动时只显示所徽和四阶段加载进度。标志、建筑贴图与工作人员就绪后，在加载层下绘制中庭、离屏背景缓存和蓝图。WebGL 2 同步对象可用时，逐帧查询显卡完成状态，随后从零开始入场动画并淡出加载层。中庭成形后导航、索引和底部工具栏依次入场。加载失败可点「重新加载」。人物按需下载。姓名旁的旋转标记和进度条对应当前请求。下载、解码和主纹理初始化完成后，才从上一画面过渡到新肖像。重复点击会复用请求，改选其他人会取消前一项，失败可单独重试。
- 「中庭新闻」同步列出两块屏幕正在播出的报道。点台名可翻阅该频道全部 12 条，当前稿件旁有绿色标记。新闻为电影设定改编，包含两部电影的关键剧情。
- 底栏 FPS 每秒刷新一次，统计实际调用主场景渲染的帧率。后台停留不计入下一次读数。
- 开场从六层中庭推近方形显示器。《流浪地球》片名、地球联合政府、移山计划、领航员计划、逐月计划、方舟计划和 550W 七枚粒子标志依次轮播。片名的数字 1 和 2 动态变换。每枚展示 6.4 秒，转场 1.6 秒。点「下一标志」可提前重组，转场中再次点击会预约下一次切换。
- 点「生命档案」展开或收起人物索引。轻触标志或点「显示肖像」可展开当前人物。点「显示标志」返回轮播。底栏叠层按钮或 V 键切换全景，R 复位视角。
- 左上索引、底部箭头和键盘方向键可切换人物。悬停或按住中央显示区域调出标注，点击三维标注的「查看档案」打开详情，点击右上所徽查看所史。
- 拖动肖像或背景都能环视中庭、调整机位。普通、近景与全景均可水平环视 90°（以中庭正面为 0°，从 −15° 到 75°）。靠近侧廊时相机平滑内收并同步调整视野。每份肖像朝向固定，点击与拖动不会拉扯粒子。滚轮或双指拉近时镜头平滑升至平视，拉远回到仰视。悬停轻拂可拨动粒子、吹动树叶、扬起微尘和激起地面涟漪。
- 按住空格预览线框，松开重建。进入蓝图模式后长按中间按钮或空格返回。
- 标志与肖像共用鼠标产生的粒子位移和高光。肖像持续以高斯渲染，扫描光沿人物表面从上向下移动，下缘粒子形成缓慢的涡流。随机失稳只作用于整体，平稳间隔约 3–6 秒。阅读时暂停自动失稳。系统开启减少动态效果时可手动切换，自动转场和失稳关闭。

- 点右下角的倒计时可在全息显示器中投影时间，再点一次返回。按[《流浪地球3》上部官宣档期](https://xinwen.bjd.com.cn/content/s6995b814e4b0cd719e9de060.html)与[香港天文台年历](https://www.hko.gov.hk/tc/gts/time/calendar/pdf/files/2027.pdf)，计时终点设为北京时间 2027 年 2 月 6 日零点，表示上映日开始。实际首场时间以影院为准。片名字形[参考图](https://yo1995.github.io/images/201902/wandering-earth.jpg)。
- 无法运行 WebGL 2 时可选[文字版](http://127.0.0.1:8753/?reader)，能阅读六份人物档案和 36 则中庭新闻。

## 场景中的七个物理典故

左下角清单用「？？？？」标记未解锁项，解锁前隐藏名称和触发位置。点已解锁名称可查看年代、科学家、实验原理、公式、动画参数和参考资料。首次点击和重播时，互动位置旁都会显示小号三维名称，演出结束后收起。仅首次发现时有粒子从触发点飞入计数器，抵达后解锁清单。鼠标移入清单或触屏按住可回看现场名称。进度仅在本次页面内有效，每次刷新回到 00 / 07。减少动态效果模式会用文字说明代替动画。

| 触发位置 | 典故与表现 |
| --- | --- |
| 左树下研究员头顶的红果 | [牛顿的苹果](https://royalsociety.org/news/2010/apple-tree-gravity/)随树枝晃动。果子落下，研究员缩头，苹果弹开。砸头是本站添加的玩笑。 |
| 右侧草坪的猫尾巴 | [薛定谔的猫](https://physicsworld.com/a/schrodinger-cat-states-like-it-hot/)开箱时随机探头或睡觉，用两种姿势演绎思想实验。 |
| 任一中庭新闻屏 | [麦克斯韦的小妖](https://physicsworld.com/wp-content/uploads/2023/05/PW2022-04-whole-issue.pdf#page=36)在桌面分选分子。再次点击显示终端，六秒后恢复新闻。 |
| 走动的研究员 | [亥姆霍兹的能量守恒](https://plato.stanford.edu/entries/hermann-helmholtz/)用停喷后的上升和下落演示动能与重力势能的转换。 |
| 方形喷口或下方底座 | [伽利略的落体](https://openstax.org/books/university-physics-volume-1/pages/3-5-free-fall)让两球从顶部同时下落、弹跳和滚动。粒子落地后重新汇聚。 |
| IQC 上方两道狭缝灯 | [托马斯·杨的双缝](https://www.physicsclassroom.com/PhysicsClassroom/media/LessonPlans/HonorsPhysics/LightColor/YoungsEquation.pdf)在柱面呈现明暗条纹。 |
| 全景中 IQC 柱右侧的施工员、吊臂或货箱 | [阿基米德的杠杆](https://math.nyu.edu/Archimedes/Lever/LeverIntro.html)以 500 千克配重和 1 吨货箱平衡两侧力矩。卷扬机提升 12.6 米，四楼接货台伸出接住箱子。运行时整机沿吊运方向亮起，落稳后再点可送回。 |

落体演示期间，主标识、连线和控制按钮会一起隐藏，直至球体淡出。首次和再次触发时，实验都会依次显示「同时释放」「同时触台」「忽略空气阻力，加速度相同」。

公式源文件位于 `site/experiments.js`。完整包中运行 `node tools/equations.mjs`，即可使用已安装的 LaTeX、amsmath 与 dvisvgm 重新生成 `site/assets/equations/` 下的七张矢量公式。网页直接显示本地 SVG，公式附有中文朗读文本，浏览器端无需安装排版工具。生成后运行 `node --test tests/equations.test.mjs` 校验公式源码摘要、图形引用和宽度。

## 场景与资产

- 场景单位为米。六层地面高度从 0 到 21，每层 4.2，天窗高约 27.5。方形发射阵列高约 17.25，底座宽约 7.72，显示区域高 16.8，默认视角从约 1.18 米高的位置仰视四层投影区和上方两层吊架。尺寸见 `site/dimensions.js` 与 `site/atrium.js`。
- 六份肖像由本地 `sogs/` 构建，参考图存于本地 `images/`。人物索引按电影分组，使用三字姓名、本人缩略图、五字职业或任务身份和片号。两位韩朵朵分别标为「地下城学生」和「预备航天员」。袭击者的本名未见于演职员表。见[人物资料与出处](docs/人物资料.md)。网页只加载 `site/assets/draw/` 中的分层显示包和 `site/assets/thumbs/` 中的缩略图。分层包需用本站加载器读取。
- `site/emblems.js` 从本地 SVG 的透明度轮廓提取距离场，分别采样正反面、倒角与侧壁。每枚 40,960 个粒子，在 GPU 上沿螺旋轨迹散开和重聚。`site/lib/grain.js` 为徽标与高斯肖像提供同一套悬停位移。`site/lib/splat-shader.js` 执行椭圆投影和球谐着色，扫描线和下缘扰动仅作用于显示。
- `site/pbr.js` 与 `site/surface.js` 用 GGX 微表面模型计算材质的受光变化。混凝土模板缝、螺杆孔、矿物纹与水渍驱动表面法线和粗糙度。金属与玻璃按反射方向近似采样天窗和回廊。湿石地面使用实时平面反射，按积水覆盖程度过滤倒影，桌面使用 512 × 288，移动端使用 384 × 216 的反射缓冲。
- 两套成年人体白模由 `site/figures.js` 按关节和截面曲线生成。骨架和行走片段来自 [tevy Casual Walker v1 LOD1](https://tevy.dev/models/casual-walker)（CC0）。运行 `node tools/crew.mjs` 可从 `docs/walker.glb` 重建骨架及动作资源。同一骨架按视距切换两档网格，19 米以外使用远景网格，回到 16 米内恢复近景。树、草、树后补光环与设备均用代码生成。
- 奶牛猫改编自 [madtrollstudio 的 Cat](https://poly.pizza/m/YvVobPlTlQ)，按 [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) 署名，见[模型来源记录](https://github.com/druboni/find-the-cat/blob/main/CREDITS.md)。运行 `node tools/kitten.mjs` 从 `docs/cat.glb` 焊接 UV 接缝并调整体型。保留 928 个主体三角面，加上眼睛、耳内和鼻尖共 1,428 个三角面。手机横竖屏的草丛待机姿态放大 50%，点击包围盒跟随缩放。开箱时恢复统一演出尺寸。草丛和开箱共用一个网格，黑白毛色、眨眼与尾巴摆动由着色器实现。
- 两块 LED 分别位于左侧立柱和中庭后墙正中。屏幕用 [Natural Earth 1:110m 陆地数据](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_110m_land.geojson) 绘制海岸线，数据为[公有领域](https://www.naturalearthdata.com/about/terms-of-use/)。可用 `node tools/land.mjs` 从 `docs/land.geojson` 重建本地文件。两块屏幕与阅读面板共用 `site/news.js`。竖屏播所内快讯，第 10 秒首次换稿，此后每 12 秒换稿。横屏交替播联合政府新闻和技术简报，每条分别显示 15 秒和 18 秒。文字、生命卡、房间、网络、地图、轨道和波形全部用 Canvas 绘制，换稿才上传纹理，扫描光由着色器生成。图表属于示意。
- 标志来自 [火种档案](https://tac.zaona.top/logo)，由 Zaona、terminator7211、琦琦参与修复，按 [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) 标注，本站调整颜色、排版并制作三维粒子版本。三维引擎和粒子代码的许可见 `site/vendor/three-LICENSE.txt`、[粒子引擎许可](site/lib/TrueSplats-LICENSE.txt)。本项目是非官方、非商业纪念作品。电影、标志与肖像相关权利归各权利人，公开代码不授予第三方素材的再使用权。

## 资源优化记录

公开仓库包含源码、可直接运行的显示包、生成脚本与测试。原始 SOG、参考图及制作素材只保留在本地完整项目中。轻量运行包只含前端、启动脚本和本机服务器，可直接解压后运行。下载量按十进制计算。下表比较相同六份肖像、相同绘制预算下的 HTTP 响应体大小。

| 下载内容 | 上一版 | 当前版本 | 减少 |
| --- | ---: | ---: | ---: |
| 初始资源，支持 Brotli 和 gzip | 545,424 B | 456,934 B | 16.2% |
| 初始资源，仅支持 gzip | 545,424 B | 484,454 B | 11.2% |
| 手机六份肖像 | 9,728,804 B | 7,787,293 B | 20.0% |
| 桌面六份肖像 | 12,950,224 B | 10,102,445 B | 22.0% |

运行 `node tools/measure-download.mjs` 通过本地 HTTP 逐项核对解压后的字节，并汇总响应体大小。可在命令末尾传入上一版解压目录进行对照。初始资源按 `site/` 中 HTML、CSS、JS、SVG、GLB 和缩略图各一次计数，排除按需加载的公式和肖像。包括稍后才执行的工作线程脚本，属于统一口径的资源清单。首次选择单人，手机另传 1.20–1.36 MB，桌面另传 1.57–1.75 MB。统计不含 HTTP 头、重试或缓存命中，未测量真机加载时间和帧率。

服务端优先采用客户端支持的 Brotli 或 gzip，分别缓存压缩结果。SOG 与 WebP 保留原始响应长度。部署时请同步更新 `site/` 所有文件，直接托管静态目录时请在服务器启用压缩。Three.js 仍为 r180，浏览器单文件引擎已随包提供。引入新的 Three.js 导出项或更新引擎后，在完整项目内执行 `npm ci` 和 `npm run build:engine` 重新构建。引擎打包脚本保留项目脚本及本地插件中出现的公开符号，请使用静态名称访问。

以下保留早期几何优化记录。

| 项目 | 旧版 | 当前版本 |
| --- | ---: | ---: |
| 工作人员 GLB 文件 | 398,112 B | 127,860 B |
| 每具白模三角面 | 9,344 | 近景 5,920，远景 1,928 |
| 树叶数 | 10,223 | 8,156 |
| 全部草木三角面 | 274,279 | 152,532 |
| LED 画布像素合计 | 2,552,832 | 417,024 |

## 导入和校准肖像

如需用自己的模型重建，请先在 `sogs/` 放入与 `site/cast.js` 各条目对应的源文件。运行网页只需要 Node.js 和支持 WebGL 2 的浏览器。重建资源另需 Python、能创建 OpenGL 4.3 上下文的显卡和下面的依赖。当前输入是单人半身像，采用 SOG v3、二阶球谐和 WebP 贴图。新增模型时，把原件放进 `sogs/`，在 `site/cast.js` 填写人物资料，`id` 与不含扩展名的文件名相同。`identity` 用作简短的职业或身份说明，`role` 显示在档案详情中，`station` 是该机位的方位角，单位为弧度。未登记的文件会跳过。

```sh
npm ci
python -m pip install numpy pillow opencv-python moderngl
npm run import:cast
```

1. `tools/calibrate.py` 从空间分布估计头肩范围，以候选轴的正反方向环绕渲染。用 [OpenCV YuNet](https://github.com/opencv/opencv_zoo/tree/main/models/face_detection_yunet) 检测双眼、鼻尖和嘴角，在全身构图和脸部近景中优化正面、俯仰和倾斜。以眼位和头肩投影统一构图。权重和许可证在 `tools/`。检测置信度用于判断是否找到正脸，不代表身份。
2. [标定参数](site/lib/views.js)和[缩略图](docs/cast-faces.png)从同一机位生成。网页将脸部正向对准该角色的初始摄像机。横竖屏切换会重新计算，环视或缩放时肖像固定。保留原始眼神、表情和身体姿势。检测失败或方向不确定时停止导入，保留当前网站。
3. `tools/portraits.py` 保留本批每份 241,900 个高斯的原始顺序、透明度和二阶球谐索引。位置用 13 位重建，旋转编码按 4 为步长取整，尺度与基础颜色拟合 64 级码本，大型球谐系数表拟合 16 级码本。量化有损，见[原件哈希及均方根误差](docs/portrait-sizes.json)。只压缩派生显示包，不改原件。
4. `tools/draw_streams.py` 按网站的固定相位抽样结果，分别打包共用行、手机独有行和桌面独有行。每端并行读取共用包与本端差量。按照每层首次引用顺序排列球谐向量，首次出现只写入零标记，重复出现才存储编号。透明度补偿按投影面积分档查表。相对于上一版显示数据未增加量化。构建时校验两档高斯顺序、动画编号、补偿值和逐点引用的全部球谐向量。报告中的 `referenceSHA256` 是分包前的基准，`decodedSHA256` 覆盖紧凑纹理，`renderedSHA256` 按实际引用展开系数并忽略字典地址。见[大小和哈希](docs/draw-sizes.json)。`tools/check_cast.py` 在临时目录中切换角色，用 Pillow 代替浏览器的 WebP 解码，再由显卡离屏执行肖像着色器。通过后才发布。[桌面 1280 × 720 中央区域](docs/cast-desktop.jpg)和[竖屏 390 × 844](docs/cast-mobile.jpg)按菜单顺序排列，只展示肖像层。
5. 可选运行 `python -B tools/match_cast.py`，用五个角度渲染图与 `images/` 下的 PNG 做 SIFT 匹配和 RANSAC 几何筛选。[匹配记录](docs/cast-matches.json)按素材名列出内点数。[三视图](docs/cast-views.jpg)和缩略图按模型文件名排序。匹配确定对应原图，角色名还需对照胸牌、服装和[电影资料](docs/人物资料.md)核实。

## 移动端优化与验证

移动端绘制缓冲不超过 60 万像素，像素比上限 1.25，单个肖像最多显示 98,304 个高斯，缓存两份档案。桌面相应为 220 万像素、1.5、131,072 个、五份。原始 SOG 保持原样，中间文件仅用于构建。建筑按至多 24 个相邻构件分组，仅排除主相机和地面反射相机都看不见的组，保留一次实例化绘制。静止镜头下约每 0.1 秒更新背景，人员、粒子和活动的吊机仍单独绘制。显卡上下文恢复后重新构建渲染目标。

本轮在默认归位视角下统计一遍主画面的建筑实例。390 × 844 时从 5,598 减至 3,154 个，1280 × 720 时减至 4,392 个。每个实例 12 个三角面。两者都保留反射所需的构件。草木的色彩与摆动系数从 32 位浮点数改为 16 位，缓冲从 3,065,064 字节降至 1,532,532 字节，位置仍为 32 位。鼠标风场归零时，着色器跳过投影和扰动计算。

以下是旧版五份临时肖像的历史测试。本机 Node.js 中对每份肖像的两档数据各预热 2 次、交替测量 10 次，五份合计每档 50 次。与上一版对比，已解码像素展开为绘制数组的耗时中位数在两轮中分别为手机预算 32.7 → 21.5 ms、43.2 → 25.6 ms，桌面预算 36.7 → 26.4 ms、49.6 → 35.8 ms。此项单测不含网络、WebP 解码、显卡上传或绘制。计时受主机负载影响，未测本轮手机实机帧率。

下表记录增加物理互动前的两版对照。每组交替预热 10 帧，测量 24 帧并用像素回读同步，单位为毫秒每帧。两种尺寸都在本机测量，竖屏数据仅模拟手机画布。最终页面的移动设备性能需要另行实测。

| 绘制缓冲 | 联合政府标志 | 图恒宇肖像 | 移动镜头 |
| --- | ---: | ---: | ---: |
| 390 × 844 | 61.70 → 50.92 | 77.18 → 52.24 | 105.98 → 91.06 |
| 1280 × 720 | 73.99 → 69.62 | 78.78 → 62.46 | 109.74 → 102.02 |

## 上一轮粒子优化对照（历史数据）

以下是早期临时肖像版本的历史性能记录，以当时已经带 FPS 的版本为基线。标志粒子由 98,304 个减至 40,960 个，漂尘、喷流和回弹粒子由 62,100 个减至 24,840 个。合计从 160,404 个降至 65,800 个。数量按单次主画面统计，地面反射的额外渲染另计。

- 肖像显示在 `site/lib/splat-order.js` 中使用独立的绘制索引表，每份从 241,900 个高斯中绘制至多 131,072 个。根据椭球在均匀方向下投影面积的均方根和不透明度分配抽样概率，采用固定相位的系统抽样。只对这份索引排序，着色器在绘制时对透明度作有上限的补偿。近看会损失部分细节。档案面板列出文件内高斯总量。
- `site/room-renderer.js` 对静止机位复用不透明建筑的颜色和深度，缓慢变化的灯带每 0.32 秒更新。相机、投影、分辨率和蓝图变化会触发重绘。倒影在静止时降低刷新频率，地面涟漪、人员、植物和 LED 仍由实时渲染处理。远处草丛缩减到完整草簇的边界。
- 三维画布限制为最多约 220 万像素。连续两次 FPS 低于 31 时降低一档，连续五次达到 54 才提高一档，三档分别为 100%、87.5%、75% 的边长。文字界面不降采样。

用 `node tools/compare-frames.mjs "<上一版解压目录>/site"` 启动[本机对照页](http://127.0.0.1:8768/)。两个版本都使用 1280 × 720 的绘制缓冲，以相同的模拟步长轮流提交，并交替交换绘制顺序。每组预热 10 帧后测量 24 帧，绘制后同步读取一个像素，计时包含提交与等待 GPU 完成的开销。两轮结果如下，单位为毫秒，数字为每帧平均值。

| 模式 | 第一轮旧版 | 第一轮新版 | 第二轮旧版 | 第二轮新版 |
| --- | ---: | ---: | ---: | ---: |
| 默认标志 | 48.00 | 37.24 | 46.56 | 38.39 |
| 图恒宇档案 | 45.68 | 35.50 | 46.96 | 36.35 |

两轮平均耗时分别减少约 20% 和 22%。普通页面的实际 FPS 受设备、后台负载与浏览器调度影响。分开测量两版时，曾出现肖像 FPS 从 9.3 降至 3.2 的情况。因此用上述交替测量比较绘制开销，不据此推断固定 FPS。

## 验证

运行 `npm ci` 后，用 `npx playwright-core install chromium` 安装测试浏览器，再运行 `node tools/check-languages.mjs`。该测试启动临时本地服务器，在 Chromium 中检查浏览器语言、手动切换、跨刷新记忆、文字档案、桌面与手机三维中庭的交互和原作链接。

公开仓库不包含制作时的原始 SOG，仅跳过原件哈希核验。下载包校验和绘制预算测试照常运行。在项目目录运行 `npm ci` 安装开发依赖后，以 `node --test` 验证模型、档案竞态、标志点选、肖像固定朝向、按下时停止拨动、徽标轮播与手动重组、全局失稳、平视推进、帧率计时、HTTP 压缩与取消、新闻换稿、LED 位置、场景尺寸、环视消隐、人体骨架、巡走路线、树冠及标注投影。测试使用真实几何和相机，覆盖七项互动、三维名称显隐、初次收集及吊装往返。安装 glslangValidator 后可运行 `node tools/check-shaders.mjs`，离线编译场景使用的自定义 GLSL ES 3.00 着色器。另需在浏览器中确认着色器、移动端布局与动画。
