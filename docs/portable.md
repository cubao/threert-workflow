# 把 ThreeRT 镜头交给另一台机器渲染

在开发机上用 [cargo-portable](https://github.com/messense/cargo-portable) 交叉编译并审计 `threert-render`。[打包脚本](../tools/portable.mjs) 再用引擎的 `bundleGame` 把三个 TypeScript 镜头和运行时分别编成自包含 JS，连同两个预设、引擎许可和第三方声明一起归档。目标机从解压目录直接运行 CLI，无需安装 Rust、Cargo 或 Node。实测 macOS 用 JavaScriptCore 加载镜头，Linux 和 Windows x64 用 QuickJS。

包的范围是原生渲染和这三个程序化镜头。驱动由目标机提供。编辑源码、重新打包、生成影片和浏览器审片仍走[开发环境](../README.md)，Node、FFmpeg、ffprobe 与审片服务均未随包分发。新增外部模型或纹理后要另带资产并从包内验证路径。发布给外部用户前还要核对依赖许可、签名及各平台分发要求。

## 在开发机准备

本次在 Apple M3 上用 [ThreeRT f485f97](https://github.com/meshy-dev/ThreeRT/tree/f485f971fdc03e4c4f58a160d62e9bf8b822df31)、Rust 1.100.0、Apple Clang 21 和 [cargo-portable 0.7.3 的本地提交 aad3682](https://github.com/messense/cargo-portable/tree/aad3682499cb0b8c8916e1f13f222cd2c691872e) 验证。已有的 `~/git/cargo-portable` 可以直接用。先按 README 做完 setup，再在本仓库根目录执行以下命令。进入引擎目录可让 rustup 使用它固定的工具链。

```sh
base="$PWD/.cache/portable"
(
  set -e
  cd .cache/ThreeRT
  cargo build --manifest-path "$HOME/git/cargo-portable/Cargo.toml" \
    --locked --release -p cargo-portable --target-dir "$base/tool"
  rustup target add x86_64-unknown-linux-gnu aarch64-unknown-linux-gnu \
    x86_64-pc-windows-gnu aarch64-pc-windows-gnullvm x86_64-apple-darwin
)
```

只构建一个平台时可只装对应的 Rust target。macOS 通用包还用到了本机已安装的 aarch64-apple-darwin 和包含 Metal 的[完整 macOS SDK](https://github.com/messense/cargo-portable/blob/aad3682499cb0b8c8916e1f13f222cd2c691872e/docs/guides/macos.md)。脚本优先查找上面构建的工具，其次查 PATH。首次构建还需下载 Cargo 依赖和目标平台的头文件、链接库。

Windows ARM64 使用 GNU/LLVM 目标。引擎锁定的 `rquickjs-sys 0.12.2` 没有附带这个目标的绑定，直接构建会报缺少 `aarch64-pc-windows-gnullvm.rs`。脚本只给这个目标加 `--features rquickjs/bindgen`，由开发机上的 libclang 根据目标头文件生成绑定。

```sh
npm run portable -- macos
npm run portable -- linux-x64
npm run portable -- linux-arm64
npm run portable -- windows-x64
npm run portable -- windows-arm64
```

构建采用 `--locked --release --audit`，关闭 LTO，默认 6 个构建任务，按需设置 `CARGO_BUILD_JOBS`。交叉编译缓存放在 `.cache/portable/target`，不替换日常渲染器。重复打包会更新 `out/portable/` 下同名的 `.tar.gz` 和 `.sha256`。包内 `manifest.json` 记录引擎提交、工具版本、目标、审计结果、渲染器与镜头 SHA-256。

在开发机运行 `npm run test:portable` 会复验 `out/portable/` 下已生成的归档，检查包名与目标、校验和、引擎版本、预设和许可，还会用当前源码重打三个镜头，逐个对照哈希。仅用于自己构建的可信归档。它不运行外平台二进制，目标机验收仍需单独做。

如果下载头文件包超时，可按[离线缓存说明](https://github.com/messense/cargo-portable/blob/aad3682499cb0b8c8916e1f13f222cd2c691872e/docs/guides/offline-and-cache.md)预热缓存。本次 Windows x64 已缓存 rust-mingw，另将日志中官方发布页的 `cross-sysroot-data-0.17.1-3-windows.tar.xz` 原名放进 `.cache/portable/data/`，再运行以下命令。工具会校验固定的 SHA-256。

```sh
base="$PWD/.cache/portable"
(
  cd .cache/ThreeRT/renderer && PATH="$base/tool/release:$PATH" \
    CARGO_PORTABLE_DATA="$base/data" cargo portable prepare --offline --target x86_64-pc-windows-gnu
)
```

## 在目标机验收

只运行可信的镜头和二进制。以 macOS 为例，把压缩包和校验文件复制到空目录，逐步检查归档、场景、图形设备和实际图像。其他目标的命令见包内 `RUN.txt`。Linux 可用 `sha256sum -c`，Windows PowerShell 可用 `Get-FileHash` 对照校验文件，运行时加 `.exe`。

```sh
shasum -a 256 -c threert-macos.tar.gz.sha256
tar -xzf threert-macos.tar.gz
cd threert-macos
./threert-render stats shots/camera.js --seed 42
./threert-render stats shots/harbor.js --seed 42
./threert-render stats shots/valley.js --seed 42
./threert-render info
./threert-render render shots/harbor.js --preset preview --width 480 --height 270 \
  --spp 6 --seed 42 --time 1.58333333 -o harbor.png
```

最后一条取《归港》第 38 帧，按 24 fps 从第 0 帧计。检查 PNG 能解码、尺寸正确、画面有内容，和同版试片对照。不同图形后端的像素可能有差异。遇到失败保留命令、设备、驱动与错误信息。

## 实测表

在同一台 M3 上为 macOS、Linux、Windows 各构建 x64 和 ARM64，得到五个包，合计约 91 MiB。六个目标全部通过编译和[静态审计](https://github.com/messense/cargo-portable/blob/aad3682499cb0b8c8916e1f13f222cd2c691872e/docs/guides/auditing.md)。五个归档的 SHA-256、内容和镜头源码一致性检查全部通过。首次构建这组目标时，`.cache/portable/target` 约占 8.2 GiB，保留它可复用编译结果。

| 包名后缀 | cargo-portable 目标 | 编译与静态审计 | 解压后的运行情况 |
| --- | --- | --- | --- |
| linux-x64 | `x86_64-unknown-linux-gnu.2.28` | ELF 通过，最低 glibc 符号版本 2.27 | 三个镜头 stats 通过。QEMU 软件 Vulkan 渲出第 38 帧 |
| linux-arm64 | `aarch64-unknown-linux-gnu.2.28` | ELF 通过，最低 glibc 符号版本 2.27 | 三个镜头 stats 通过。软件 Vulkan 按试片参数渲出第 38 帧 |
| windows-x64 | `x86_64-pc-windows-gnu` | PE 通过，MSVCRT | Wine 10 下三个镜头 stats 通过。容器没有可用的图形设备，未出图 |
| windows-arm64 | `aarch64-pc-windows-gnullvm` | PE 通过，UCRT | 没有 Windows ARM64 运行环境，未执行 |
| macos | `universal2-apple-darwin.13.0` | Mach-O 双架构通过，最低部署版本均为 13.0 | M3 上三个镜头 stats 通过，Metal 渲出的第 38 帧与原试片逐像素一致。Intel 仅做静态检查 |

macOS 包在开发机上用 `codesign --sign -` 对两个架构进行临时签名。可在解压目录运行 `lipo -archs threert-render` 和 `codesign --verify --strict --all-architectures threert-render` 复核。未做 Developer ID 签名、公证或最低系统版本实机测试。

Linux 测试在 OrbStack 的 Debian 13 容器内断网进行。只挂载解压目录和空的输出目录。Vulkan 来自容器内的 Mesa 25.0.7，`info` 显示 llvmpipe、CPU。没有在 glibc 2.28 老系统或 Linux 独显真机上测试。

两种 Linux 目标的 camera、harbor、valley 分别报告 27,684、26,798、87,454 个三角形。ARM64 包按上文参数出图，与原 Metal 试片 `draft-abdb7cc89d32` 第 38 帧对照。逐像素比较解码后的 RGB，三个通道的平均绝对误差为 0.0042，通道范围为 0 到 255。

在独立 Debian 容器用 Wine 10 启动 Windows x64 的 `threert-render.exe`，三个镜头的三角形数和 Linux 相同。`info` 报 `no GPU adapter`。Windows 桌面真机与驱动兼容性仍待测试。

在 M3 的默认 amd64 转译环境下，x64 包能加载场景和枚举设备，出图时发生段错误，单独设置 `THREERT_HWRT=0` 仍会复现。换用 QEMU 10.0.13 的用户态模拟后，同一份 x64 二进制成功生成可解码的 PNG。下列命令需要环境已有 `qemu-x86_64`、x64 系统库和软件 Vulkan。使用 160 × 90、1 spp 缩短模拟测试耗时，只检查构图与输出。

```sh
THREERT_HWRT=0 LP_NUM_THREADS=3 LP_NATIVE_VECTOR_WIDTH=128 \
  qemu-x86_64 ./threert-render render shots/harbor.js --preset preview \
  --width 160 --height 90 --spp 1 --seed 42 --time 1.58333333 -o harbor-160.png
```

[上游目标列表](https://github.com/messense/cargo-portable/blob/aad3682499cb0b8c8916e1f13f222cd2c691872e/docs/reference/targets.md)还覆盖其他系统。每个项目仍受自身依赖、SDK 与运行环境限制。[移动端指南](https://github.com/messense/cargo-portable/blob/aad3682499cb0b8c8916e1f13f222cd2c691872e/docs/guides/mobile.md)描述的是 Android JNI 动态库和 iOS 静态库，后续还需要 Gradle 或 Xcode 接入、签名和安装测试。本次只验证桌面 CLI。
