# threert-workflow

用 TypeScript 搭景和编排镜头，在本机用 [ThreeRT](https://github.com/meshy-dev/ThreeRT) 做无窗口路径追踪。目标是给创作者一条从低成本试片、看图修正到可复跑成片的短路径。

## 准备引擎

需要 Git、Node.js 24.2+、npm、rustup、系统编译工具和 FFmpeg（含 libx264、ffprobe）。首次运行会下载依赖并编译 Rust，预留数 GB 空间。在本仓库根目录执行：

```sh
node tools/setup.mjs
node tools/doctor.mjs
```

安装脚本优先从同级 `../ThreeRT` 克隆，缺省用 GitHub。引擎源码、工具链构建产物留在 `.cache/ThreeRT`，不会向同级仓库写入。固定提交见 [engine.mjs](tools/engine.mjs)。只运行可信的场景代码。

## 思路来源

[创作复盘](https://x.com/Khazix0918/status/2133770464149623120) 提醒我们尽早用真实画面和工程统计发现问题。[讨论](https://x.com/i/grok/share/bGVnYWN5_c121adf6-328a-4c86-b973-312b24b113a7) 提出了无头渲染和浏览器调试的需求。沿用 pyframes 的绝对帧时钟、接触表与导出记录思路。ThreeRT-research、pyframes 都只作参考。

## 浏览器看机位

```sh
npm run typecheck
node tools/web.mjs camera            # 浏览器打开打印出的本机地址，Ctrl-C 停止
node tools/web.mjs camera --check    # Chrome 无头跑 120 帧，输出 out/web/camera.png
```

Play 跟随编排的镜头，Orbit 在起始姿态自由环绕。修改源码后重新运行。这里用上游 three.js WebGL 适配器，控制台会报告丢失的效果，例如矩形灯阴影。Chrome 在非默认位置时用 `CHROME` 指定可执行文件。原生渲染不依赖 Chrome。

## 原生镜头

```sh
node render.mjs camera draft stats
node render.mjs camera draft board
node render.mjs camera draft 48
node render.mjs camera draft movie
node render.mjs camera draft seek
node render.mjs camera final movie
```

每次打印版本目录 `out/<镜头>/<档位>-<指纹>/`。board 只渲六帧，movie 复用已有帧，校验 PNG 后编码静音 H.264，实解 MP4 并核对帧数、时长、尺寸和帧率。seek 乱序重渲并比较 RGBA 像素。导出记录在 manifest.json。检查接触表 board.png 和 movie.mp4 后再提高画质。
