# 从 Scenario 3D 工作室到 ThreeRT 镜头制作

**优先做逐帧构图检查。** 镜头作者写下哪段时间必须看见什么，程序找出最容易出画的帧，ThreeRT 把这些帧渲出来供人判断。已有的六帧接触表继续看节奏。首个外部模型接入前，再把文件内容纳入版本校验。

调研时在《归港》两个历史版本和一个临时 GLB 转台上做了验证。后续已将[逐帧构图检查](../README.md#逐帧构图检查)接入渲染和审片室，见[三个镜头的实测](validation.md#逐帧构图检查)。下文保留原实验方法，外部资产管理仍是建议。

## 原帖里值得借鉴的分工

[Hervé Nivon 的原帖与演示](https://x.com/hervenivon/status/2134291575798718647)把工作分为动画、美术、建模、材质与灯光、世界搭建、生产管线。约 25 秒能看到飞机加装浮筒，30 秒展示展柜布光，35 秒展示模型交付。这些是不同示例，无法据此判断单个资产能否自动走完全程。

[项目说明](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/README.md#L42-L53)区分两种工具。生成服务通过 Scenario MCP 工作，[3D 生成流程](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/scenario-3d/SKILL.md#L22-L43)还要检查模型权限和成本。本机专家工具依赖相应软件。原帖称 184 个技能，按 [0.64.0 的目录](https://github.com/scenario-labs/skills/tree/ba5474f9524b504f77834029e88bc6eac863325d/skills)递归数到 200 份 `SKILL.md`，含 87 份顶层技能、61 份 DCC 软件技能、52 份游戏引擎技能。全库涵盖图像、音频、视频等领域，原帖未提供 184 项的清单。

最适合这里的是 [Blender 专家入口](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-expert/SKILL.md#L85-L102)的交接方式。一个入口按任务选择步骤，每步留下能复查的图、数字和未验证项。在这里，**可编辑的镜头以 TypeScript 为准，画面以 ThreeRT 原生输出为准，是否通过由人决定**。一个会话就能按下面的顺序工作，只有需要外部资产时才引入相应工具。

| 阶段 | 在这个仓库里做什么 | 交给下一步的内容 |
| --- | --- | --- |
| 分镜与机位 | 写明主角、动作、必须看清的时段和允许出画的部分。按[叙事节点检查](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-previs-storyboard/scripts/bx_previs.py#L381-L409)核对动作顺序。先用简单几何摆位 | 镜头意图、首尾姿态、动作转折帧和候选机位 |
| 模型与材质 | [资产](../assets/)用局部坐标。新主角先固定姿态和灯光，按[多视角检查](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-expert/scripts/bx_review.py#L232-L261)看正、侧、斜、背面 | 可复用的模型和控制点、尺寸、轴向与多视角图 |
| 动画与灯光 | 在 [shots/](../shots/) 按绝对时间控制姿态，固定曝光。先查主体边距和[屏幕运动](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-animation/scripts/bx_anim.py#L621-L667)，按需[逐灯试照](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-lighting-rendering/scripts/bx_light.py#L1997-L2045) | 场景统计、六帧接触表、附原因的补看帧 |
| 审片与交付 | ThreeRT 出完整 draft，连续看运动并做 seek。沿用[提交、回执和同帧对比](../README.md#从意见到改稿)。按[返工建议](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/scenario-refine-loop/SKILL.md#L21-L62)每次隔离一个疑点 | 原版 ID、帧号、圈注、具体改动、新版 ID。人工通过后再从审片室导出 |

## 实验一 · 比六帧接触表多看到了什么

[上游的构图脚本](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-animation/scripts/bx_anim.py#L1051-L1169)逐帧投影模型。[视线检测](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-previs-storyboard/scripts/bx_previs.py#L1178-L1254)则单独找遮挡物。先验证前一项，选用[有真实返工记录的《归港》](validation.md#归港)。

上排为原版，下排为修订版。从左到右是第 38、55、82 帧，取自两版 draft MP4 解码结果。注意船底、上沿的灰边，以及右下角的白色尾迹。

![归港两个版本的第 38、55、82 帧，原版的船底被裁掉，修订版尾迹完整](harbor-framing.jpg)

| 480 × 270 画幅下的测量 | 原版 `447a964` | 修订版 `43eaf33` |
| --- | ---: | ---: |
| 第 38 帧船身到底边 | −11.17 px | +22.18 px |
| 全段船身到底边的最小距离 | −20.48 px，第 55 帧 | +16.78 px，第 55 帧 |
| 全段尾迹到底边的最小距离 | −33.26 px，第 54 帧 | +5.22 px，第 82 帧 |
| 全段塔尖到顶边的最小距离 | +6.13 px，第 50 帧 | +15.80 px，第 50 帧 |
| 画面角落超出海面范围 | 第 43 至 95 帧，共 53 帧 | 0 帧 |

[原接触表](../tools/media.mjs#L9-L12)已包含第 0、19、38、57、76、95 帧，足以看出旧版裁切。逐帧检查的价值是找出**问题从哪帧开始、最严重在哪帧、返工后还剩多少余量**。例如修订版只看接触表，尾迹最小下边距是 6.94 px。全段最小值比它少 1.72 px。若创作者要求至少留 6 px，就会漏报。这个阈值仅用于举例。

### 复算方法和边界

按 [README](../README.md#第一次运行) 完成 setup，保留上述两个 Git 提交，在仓库根目录执行以下命令。

```sh
npm run doctor
node docs/harbor-framing.mjs
```

[实验脚本](harbor-framing.mjs)将两版镜头和资产代码分别读到临时目录，复用固定版 ThreeRT 的场景构建与[透视相机约定](https://github.com/meshy-dev/ThreeRT/blob/f485f971fdc03e4c4f58a160d62e9bf8b822df31/renderer/src/scene.rs#L2475-L2489)。按 `i / 24` 更新共 96 帧，把船身、两条尾迹、塔顶球体的网格顶点变换到相机空间，计算到指定画边的有符号距离。负值代表几何越界。另从画幅四角发射射线，与海面平面相交，检查落点是否在海面矩形内。乱序重复计算第 95、0、48、95、0 帧，结果一致。

本次核对了两版试片 `draft-7c234c7c90ec` 和 `draft-abdb7cc89d32` 共 192 张原生 PNG 的文件及像素哈希，完整解码了两条视频，并抽看原图。脚本只复算几何，依赖这两次提交的固定对象顺序。水下顶点也会计入，数值不能当成可见像素数。遮挡、玻璃反光、穿插与有意出画留给原生图和连续播放判断。

当前版本运行 `node render.mjs harbor draft framing` 会自动选出下面三帧。`board` 也会补齐这些帧，接着做 movie 时可以复用。

```sh
node render.mjs harbor draft board
node render.mjs harbor draft 50    # 塔尖
node render.mjs harbor draft 55    # 船底
node render.mjs harbor draft 82    # 尾迹
```

## 实验二 · 换了模型，为什么还会看到旧图

[ThreeRT 的打包器](https://github.com/meshy-dev/ThreeRT/blob/f485f971fdc03e4c4f58a160d62e9bf8b822df31/tools/bundle-game.ts#L1-L7)把场景脚本打进 bundle，由渲染器按路径读取 GLB。[当前版本号](../render.mjs#L47-L55)使用 bundle、引擎、二进制和渲染设置。[补帧逻辑](../render.mjs#L74-L78)检查已有 PNG 是否完好。三个正式镜头用程序化资产，以下风险出现在运行时另外读文件的场景。

在临时目录复用本仓库的渲染脚本和 [ThreeRT 的 GLTFModel](https://github.com/meshy-dev/ThreeRT/blob/f485f971fdc03e4c4f58a160d62e9bf8b822df31/scenes/glb-asset.ts#L22-L28)。用本地几何生成一个浮标，导出红、蓝两份自含 GLB，只改变漆色。固定机位、曝光、种子 42，让模型按绝对时间转一圈。下图是两个独立输出目录的第 38 帧。

![同一机位的红蓝浮标，两次独立出图画面不同](buoy.jpg)

| 操作 | 实测结果 |
| --- | --- |
| 先渲红色，再将同路径 `assets/buoy.glb` 换成蓝色，重跑第 38 帧 | 仍为 `draft-da87534d1175`，命中旧缓存，画面仍红 |
| 保留红版，另用空输出目录渲蓝版 | 两版 ID 相同，96 对同帧的 RGBA 哈希全部不同。两版各自通过接触表检查、视频解码和 seek |
| 让镜头分别引用 `assets/<文件 SHA-256>.glb`，重渲第 38 帧 | 红版 `draft-0d860e6356f9`，蓝版 `draft-a8fb0a110211`，PNG 与各自独立渲染逐字节相同。蓝版带红版的 `REVIEWED_DRAFT` 被拒绝，再次请求蓝版命中正确缓存 |

只改路径的对照说明可以沿用现有版本机制。**文件名本身不保证内容没被覆盖。** 第一个外部模型建议只接自含 GLB，采用以下做法。

1. 参考[导出回读检查](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-export/SKILL.md#L50-L75)，记录来源、许可、内容哈希、单位、朝向、支点、材质和动画片段。拒绝未登记的外链依赖。先在 ThreeRT 固定灯光下转台验收，再放进镜头。
2. 按内容哈希命名文件，令镜头显式引用，保留旧文件。渲染、复用缓存和交付前重新计算哈希并与清单核对。扩展到独立贴图或 HDR 时，一并记录该镜头实际依赖的所有文件。替换无关素材不应使其他镜头失效。
3. 同步检查[审批导出与成片匹配](../review.mjs#L53-L65)、[便携包清单](../tools/portable.mjs#L54-L68)和 [WebGL 资源目录](../tools/web.mjs)。目前打包脚本没有复制外部模型，预览服务默认从[引擎目录](https://github.com/meshy-dev/ThreeRT/blob/f485f971fdc03e4c4f58a160d62e9bf8b822df31/tools/three/browser.ts#L48-L57)寻找资产。验收时应让解压后的包独立出图。

实测环境为 Apple M3、Metal、ThreeRT `f485f97`。转台使用 480 × 270、6 spp、24 fps、4 秒。哈希路径对照只测单帧和命令行校验。换一个临时目录复验时，bundle 中的路径注释让 ID 发生变化，四张第 38 帧 PNG 均与对应的首次结果逐字节相同。复验时应比较同一目录内换料前后的 ID。未安装 Scenario 技能、调用付费生成服务或使用 Blender，未验证外部资产的网页导出、便携包和跨平台表现。

## 建议下一轮怎么做

- **《归港》已经复验。** 检查器复现了原版第 38 帧裁切和修订版第 82 帧的最小余量。原接触表和人工审批保留。
- **《对焦》和《山线》按问题取样。** [镜筒](../shots/camera.ts#L30-L38)从第 24 帧开始变化，第 72 帧到位。锁住姿态分别看模型角度和每盏灯的作用。[列车](../shots/valley.ts)在同一时刻做[等主体大小的焦距对比](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/dcc/blender/scenario-blender-previs-storyboard/scripts/bx_previs.py#L681-L706)，用原生图比较车顶、山线和桥拱的层次。
- **按需开放资产入口。** 程序化模型继续直接复用。需要复杂造型时再接 Blender 或生成服务。角色动作可从[按片段和时间设置姿态](https://github.com/meshy-dev/ThreeRT/blob/f485f971fdc03e4c4f58a160d62e9bf8b822df31/scenes/mannequin.ts#L36-L42)开始试验，另验根运动、足底接触和跳帧。[视频动捕](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/scenario-video-to-motion/SKILL.md#L9-L16)和[高斯泼溅场景](https://github.com/scenario-labs/skills/blob/ba5474f9524b504f77834029e88bc6eac863325d/skills/scenario-3d-worlds/SKILL.md#L9-L19)有独立的骨架或数据格式要求，暂不纳入默认流程。
