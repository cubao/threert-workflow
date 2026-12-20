# threert-workflow

写一个 TypeScript 镜头，让 ThreeRT 在本机逐帧渲染。在浏览器暂停、圈注、讨论，整轮意见交给 Codex 修改，再回到原帧对比新旧版本。

[看 12 秒样片](docs/preview.mp4) · [三个镜头的实测与返工](docs/validation.md) · [审片界面](docs/review.jpg) · [Agent 工作说明](AGENTS.md)

![对焦、归港、山线三个原创镜头](docs/shots.jpg)

| 镜头 | 创作练习 | 直接改这里 |
| --- | --- | --- |
| 对焦 · camera | 环绕产品，伸出镜筒，让补光在玻璃上移动 | [灯光与曲线](shots/camera.ts) · [机身模型](assets/camera.ts) |
| 归港 · harbor | 跟着拖船靠岸，同时保住船尾和塔尖 | [机位与船路](shots/harbor.ts) · [海岸资产](assets/coast.ts) |
| 山线 · valley | 双车厢驶过拱桥，用近桥、树林与雪山产生视差 | [跟拍和树林](shots/valley.ts) · [列车与桥梁](assets/rail.ts) |

## 第一次运行

已验证 Apple M3、macOS、Node 26.13、npm 11、rustup、系统编译工具、Git、FFmpeg 与 ffprobe。FFmpeg 要有 libx264。需要能跑 ThreeRT 的 GPU。首次准备需要联网下载 npm 和 Cargo 依赖，Rust 版本跟随引擎。预留数 GB 磁盘，本次引擎副本连构建产物约 1.9 GiB。

在仓库根目录运行。若已在这台机器完成过 setup，直接从 doctor 开始。

```sh
npm run setup
npm run doctor
node render.mjs harbor draft board
node render.mjs harbor draft movie
npm run review
```

打开 [本机审片室](http://127.0.0.1:4173/?shot=harbor)。服务只监听本机，Ctrl-C 停止。换端口用 `npm run review -- 4174`。仅生成接触表的版本不会出现在审片室里。

要一次看三个镜头，在另一终端执行 `npm run reel -- draft`，然后点“刷新版本”。生成物在 `out/reel-draft.mp4`。已有完整渲染结果时，审片服务可以直接启动。

安装脚本优先从同级 `../ThreeRT` 克隆，否则从 [上游](https://github.com/meshy-dev/ThreeRT) 克隆。它在 `.cache/ThreeRT` 里检出[固定提交](tools/engine.mjs)，按上游锁文件安装并编译。全部示例都使用程序化资产。无需下载上游素材包，也不需要 ThreeRT-research 或 pyframes。场景是可信可执行代码。

**只在另一台机器上渲染**时，可以在开发机用 [cargo-portable 交叉编译和打包](docs/portable.md)。例如准备好对应工具链后运行 `npm run portable -- linux-x64`，把 `out/portable/` 下的压缩包和校验文件带到目标机。包内有原生渲染器、预设和三个编好的镜头，运行它们无需 Rust 或 Node。各平台的出图验证范围见链接中的实测表。

## 从意见到改稿

1. **定位画面**。选镜头和版本，空格播放，左右键逐帧。播放时显示 MP4，暂停后读取该帧原生 PNG。时码依次为分、秒、帧，首帧为 0。
2. **讨论**。在画面上拖出椭圆，写意见并点“添加批注”。也可以只写文字。点“回复”补充约束。时间线圆点和批注时间码能返回具体画面。切换帧会清除尚未添加的圈注。
3. **提交**。点“提交本轮反馈”冻结本轮。此后添加的批注进入下一轮。反馈保存在 `reviews/<镜头>/<版本>.json`。任务单含版本、原图路径、帧号、时间、圈注和回复。浏览器不会自动唤醒 Codex。回到当前仓库的 Codex 会话，可以直接说“处理已提交的审片意见，回传新版供我对比”。
4. **复看**。点“刷新版本”，从旧版回执打开新版，或在新版点“查看修改前”。同帧对比时拖动滑块，左边为对比版，右边为当前版。地址栏保留版本、帧号与分界位置。同帧比较要求两版帧率与帧数相同。
5. **定稿**。在满意的试片上点“通过此版”，再点“导出成片”。系统重新核对试片与当前源码、引擎及参数，匹配才会渲染或复用对应成片。选“下载 MP4”保存。如果改过代码，请生成新试片重新审阅。

给处理意见的人或 Agent 用的命令如下。ID 从任务单和渲染输出里取。回传前先看修改帧和完整试片。

```sh
node review.mjs inbox
node render.mjs harbor draft 38
node render.mjs harbor draft movie
node render.mjs harbor draft seek
# 用实际 ID 替换下面的占位符
node review.mjs resolve harbor <旧版ID> <轮次> <新版ID> "调整机位，船底和塔尖都能看到"
```

## 出图、补帧和合辑

`node render.mjs <镜头> [档位] [动作或帧号]` 默认生成 draft 接触表。三个示例均为 24 fps、4 秒。原生打包用上游 bundleGame，路径追踪用 threert-render serve，按绝对秒数定位。

| 档位 | 尺寸 | 每像素采样 | 用途 |
| --- | --- | ---: | --- |
| draft | 480 × 270 | 6 | 快速构图、节奏与审片 |
| final | 960 × 540 | 24 | 本项目默认成片 |
| still | 1920 × 1080 | 48 | cinematic 预设检查单帧 |

```sh
node render.mjs camera draft stats    # 场景统计，与上个同档版本比较
node render.mjs harbor draft framing  # 逐帧测构图，只补渲各项选中的帧
node render.mjs camera draft board    # 六个时刻的接触表，另出构图标记图
node render.mjs camera draft 48       # 第 2 秒
node render.mjs camera draft movie    # 完整序列，缺帧或校验失败时补算
node render.mjs camera draft seek     # 乱序重渲，对比 RGBA 像素
node render.mjs camera final movie
node render.mjs camera still 36
npm run reel                          # 顺序生成三段 final，再合成 out/reel-final.mp4
```

命令行可直接制作指定档位，审片通过检查用于网页导出。合辑按 [cuts.ts](shots/cuts.ts) 中的顺序无重编码拼接，附同名 JSON。输出为静音 H.264。新编码的视频会经 ffprobe 计帧和 FFmpeg 完整解码。

每次出图会打印 `out/<镜头>/<档位>-<指纹>/`。里面有 `frames/`、`manifest.json`，以及按动作生成的 `board.png` 和 `movie.mp4`。清单包含引擎、设备、参数、原生统计、逐帧耗时与哈希。版本由 bundle、渲染器二进制、引擎提交和渲染设置共同决定。外部文件不在当前指纹内，增加外部素材时要把内容哈希纳入版本。

每批最多 12 帧，一个原生进程串行处理。每批写完更新清单。中断后重跑原命令。若提示锁占用，先核对 `.cache/render.pid` 中的进程，确认已结束再移除残留锁。保留要回看的版本和 `reviews/`，清除对应 `out/` 之后任务单仍在，原图和视频需恢复。

## 逐帧构图检查

写完机位先跑 `node render.mjs harbor draft framing`。它按 `i / fps` 遍历镜头，选出每个主体最需要看的帧，同一帧只渲一次。原生 PNG 放进正常帧缓存。`board` 和 `movie` 都自动做这一步，原有六帧接触表继续看节奏。没有标记的镜头仍可直接跑 `board` 和 `movie`。

![三段试片里最接近画边的主体，归港尾迹在第 78 到 84 帧贴边](docs/framing.jpg)

- **看结果**。控制台列出主体、帧号、边距和连续提醒区间。版本目录里的 `framing.json` 保存规则和逐帧数据，`manifest.json` 保存摘要。有选中帧时，`framing.png` 在原生图的副本上标出主体。数字按当前渲染分辨率计算。[查看三段实测](docs/validation.md#逐帧构图检查)
- **复看**。生成 `movie` 后打开审片室。在时间线下点“尾迹”，跳到最靠边的一帧，用左右键看白框和边距变化。复制地址可保留版本、帧号和所选主体。播放或同帧对比时隐藏白框。“关闭标记”可恢复干净画面。检查不会写批注、移动机位、阻止导出或代替人工通过。
- **读数字**。边距为负表示几何出画。默认把小于 6 px 的非负边距标为贴边，按画幅高度等比缩放，540p 对应 12 px。主体缺失、超出相机深度范围和海面覆盖不足单独提示。按严重程度优先选帧，同类优先选边距最小或露出角落最多的帧。

在镜头或资产的构建函数中用 [watch](assets/framing.ts) 标记对象。下例只要求船身在第 12 至 84 帧留出右侧和下方空间。

```ts
import { watch } from '../assets/framing.ts';

// 在构建函数里，boat 已加入场景
watch('船身', boat, { edges: ['right', 'bottom'], range: [12, 84], margin: 6 });
```

省略选项即检查全段、四边。帧从 0 开始，区间包含两端。每个标签和检查对象在镜头内须唯一。父对象不重复计入单独标记的子树。用 `addedChildren: true` 单独选取从标记处到构建结束新增的直接子对象，见[尾迹](assets/coast.ts)。用 `cover: true` 检查画面四角射线是否落在长方体顶面内，见[海面](shots/harbor.ts)。

[检查器](tools/framing.mjs)在独立的 ThreeRT 场景中投影透视相机下的刚性网格，支持实例。被遮挡和水下的顶点也会计入。暂不支持直接测量 GLB 或蒙皮模型。遮挡、穿插、反光和有意出画仍需看原图及连续播放。只调整标记规则后重跑 `framing` 并刷新审片室即可更新报告。原生 bundle 相同会沿用原版本和审批记录。

## 修改镜头

复制 [shots/camera.ts](shots/camera.ts)，给文件名和 `shot()` 传入相同的小写英文标识，在 [cuts.ts](shots/cuts.ts) 登记秒数。在构建函数里摆放模型、灯光和相机，返回用进度 p 计算姿态的函数。p 取当前秒数除以镜头时长。每次直接赋值，避免从前帧累加。新增镜头默认显示英文标识，可在 [review/app.js](review/app.js) 添加中文名。

```sh
npm run typecheck
npm test
node tools/web.mjs harbor           # 打印本机 Play 和 Orbit 地址
node tools/web.mjs harbor --check   # 无头 Chrome 跑 120 帧
npm run test:review                 # 需要同一镜头已有 draft 和 final，使用独立临时反馈目录
```

WebGL 机位调试与原生审片是两个入口。前者能自由环绕，修改源码后重启命令，画面可能缺少灯板阴影和辉光。后者直接看原生结果。Chrome 在非默认位置时设置 `CHROME` 为可执行文件路径。原生出片无需浏览器。

## 设计参考

[从 Scenario 3D 工作室到 ThreeRT 镜头制作](docs/research.md) 用《归港》两版镜头复算逐帧构图，并用红蓝浮标验证外部 GLB 如何影响缓存和审片版本。

[创作复盘](https://x.com/Khazix0918/status/2133770464149623120) 提醒我们先小样、看图返工、复用资产。[前期讨论](https://x.com/i/grok/share/bGVnYWN5_c121adf6-328a-4c86-b973-312b24b113a7) 提出了无头出图和浏览器调试的需求。[dotey 的审片讨论](https://x.com/dotey/status/2134194673623224419) 启发了按轮提交、版本回传和同帧比较。绝对帧时钟、随机访问验证、接触表和导出记录借鉴 pyframes。
