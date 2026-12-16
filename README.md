<div align="center">

# MosaicReader

[![在线体验](docs/badges/web.svg)](https://shiaoming123.github.io/MosaicReader/) [![Windows 预览版 v0.4.0](docs/badges/release.svg)](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) [![桌面构建状态](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml/badge.svg?branch=main)](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml) [![Apache 2.0 许可](docs/badges/license.svg)](LICENSE)

**把候选字也打一次马赛克，看看哪一个更像。**

[浏览器里试一张](https://shiaoming123.github.io/MosaicReader/) · [Windows 下载](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) · [macOS / Linux](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.1) · [逐张看实测](https://shiaoming123.github.io/MosaicReader/#results)

简体中文 · [English](README.en.md)

[![进入 MosaicReader 网页版。马赛克之下，还剩多少信息？](docs/assets/preview.png)](https://shiaoming123.github.io/MosaicReader/)

</div>

MosaicReader 在你的设备上推测规则马赛克中的文字。它试着找出字体、字号和色块位置，再把候选文字渲染、打码，和截图逐块比较。你可以点开任意一个字，核对原图、替换候选、撤销，最后复制修订结果。

**第一次用，建议先试[这个例子](https://shiaoming123.github.io/MosaicReader/#case-20)。** 同一张图，Windows 读出了「周未然打算周末出门」，测试用的浏览器却把「周」读成了「芮」。你可以看见每一个错字，也可以用自己的设备再跑一次。

## 从一张图开始

| 入口 | 适合的场景 | 准备工作 |
|---|---|---|
| [网页版](https://shiaoming123.github.io/MosaicReader/) | 快速试用、框选文字、手动指定字体或色块 | 使用新版浏览器，无需账户或 API 密钥 |
| [Windows x64 · v0.4.0](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.4.0) | 离线使用，处理常见 Windows 中文字体 | 解压约 1.53 MiB 的 ZIP，保留同目录的 `freetype.dll` |
| [macOS / Linux · v0.3.1](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.1) | 使用系统本地中文字体 | 按平台选择 ARM64 或 x64，运行时已随包提供 |

1. 打开[交互样例](https://shiaoming123.github.io/MosaicReader/#demo)。切换 4、6、8 像素色块，拖动滑块对比打码前后。滑块展示已知原文。
2. 点击「用这张图实际识别」。识别器会读取打码后的像素，预选样例字体，自动搜索字号和网格。换成自己的图片时，建议先用原尺寸 PNG。
3. 点选结果里的字。左侧定位对应色块，右侧列出候选。图中选中的是「修」。如果没找到文字，先框选一行，再试试指定原始字体。

[![网页实测。左侧是放大的合成截图，右侧选择「修」并展开候选字](docs/assets/workspace.png)](https://shiaoming123.github.io/MosaicReader/#case-06)

网页版和 Windows v0.4 均可切换简体中文、繁體中文、English、日本語、한국어。**识别以简体中文为主**。网页另外提供繁体中文、日语、韩语和等宽英文实验模式，准确度各不相同。

## 它能读对多少

我们用 Windows TextRenderer 生成了 24 张简体中文图片，共 201 个字位。三种字体各 8 张，字号 16–24 像素，均值色块边长 3–8 像素。每次都让程序自己估计参数，记录未经修订的输出。

| 同一批输入 | 微软雅黑 | 宋体 | 黑体 | 整句正确 | 读错 / 拒识 | 字符错误率 |
|---|---:|---:|---:|---:|---:|---:|
| Windows v0.3.0 | 8/8 | 8/8 | 5/8 | 21/24 | 2 / 1 | 9.95% |
| **Windows v0.4.0** | **8/8** | **8/8** | **8/8** | **24/24** | **0 / 0** | **0%** |
| 网页版 · Chromium 151 | 8/8 | 8/8 | 3/8 | 19/24 | 2 / 3 | 15.92% |

[![24 张图的实测。浏览器未能准确读出 5 张黑体图，点开可逐张检查](docs/assets/proof.png)](https://shiaoming123.github.io/MosaicReader/#case-20)

| 逐张重试 | 真实输入条件 | 已知原文 | 浏览器初始输出 |
|---|---|---|---|
| [06 · 读对](https://shiaoming123.github.io/MosaicReader/#case-06) | 微软雅黑 21 px，7 × 7 | 木匠正在修纸风筝 | 木匠正在修纸风筝 |
| [20 · 误读](https://shiaoming123.github.io/MosaicReader/#case-20) | 黑体 19 px，6 × 6 | 周未然打算周末出门 | **芮**未然打**蓉吉**末**绂**门 |
| [17 · 拒识](https://shiaoming123.github.io/MosaicReader/#case-17) | 黑体 16 px，3 × 3 | 这张票不能再使用 | 未返回文字 |

**这组数据只说明受控条件下的表现。** 文字为合成短句，字体与开发环境相近。换成 Pillow 绘制的另一组 12 张图，同一浏览器只读对了 6 张。拒识的正例按整句缺失计入字符错误率。没有真实原文的私人截图不参与计分。

- 同机按相同顺序运行，Windows 识别引擎的单图耗时中位数从 911.5 ms 降到 594 ms，约少 35%。这里不含程序启动和文件解码。
- 网页版从导入到显示结果的中位数为 920 ms，已完成页面资源加载。这一计时包括图片解码、界面更新和测试工具开销。
- 另有 40 张回归图。Windows 发布包读对了 36 张文字图，4 张干扰图均未返回文字。浏览器在同组中读对 27 张文字图，4 张干扰图也均未返回文字。

[Windows 评测](docs/evaluation.md) · [浏览器评测](docs/browser.md) · [挑战集与复现方法](tests/challenge.md) · [回归测试](tests/README.md)

## 色块里还剩下什么

一个 24 × 24 像素的字，如果每 6 × 6 像素取一次平均，就只剩 16 个数。黑色笔画覆盖得多的地方，色块通常更暗。试着把「宁」「字」「守」分别做同样处理，就能看到它们的差异。

[![选择「宁」「字」「守」，比较模拟色块和样本之间的亮度差](docs/assets/how.png)](https://shiaoming123.github.io/MosaicReader/#how)

实际截图更复杂。一个色块可能跨过两个字，文字起点也很少刚好落在网格线上。识别器先找规则网格，再搜索字形、字号和位置，最后对整行的相邻字一起评分。简体中文可以借助从 [jieba](https://github.com/fxsjy/jieba) 词典提取的统计数据。网页里标记小圆点的字还可查看上下文建议，自行决定是否采纳。

**读起来通顺也可能是错的。** 匹配误差描述像素差异，无法换算成正确概率。二次缩放、JPEG 压缩、未知字体、模糊和过粗色块都可能导致误读或拒识。纯色覆盖没有可供这套方法比较的字形信息。

## 数据留在哪里

网页首次打开会加载本站的程序、字体、词频和公开测试图。你选的截图和本机字体文件在当前浏览器处理。应用只把界面语言偏好写入本地存储。复制结果会写入系统剪贴板。[断网测试](docs/browser.md)覆盖了导入、识别、修改和样例重试，测试期间没有新增 HTTP 请求。刷新网页仍可能需要联网。

Windows 版可完全离线运行。两个版本都不需要显卡、模型文件或云端账号。仅检查有权查看的图片。分享截图时，建议用不透明色块覆盖敏感内容，导出不带原始图层的图片并重新打开检查。

## 桌面版

<details>
<summary><b>Windows 使用说明与快捷键</b></summary>

运行环境为 Windows x64、.NET Framework 4.8 和相应的中文字体。预览包未签名，可对照发布页的 `SHA256SUMS.txt` 校验 ZIP。运行 `MosaicReader.exe`，打开随包的 [sample.png](docs/sample.png)，预期可以读到三行文字，第一行为「春天到了去看海」。

![Windows 预览版识别三行打码文字](docs/zh.png)

| 操作 | 用法 |
|---|---|
| 打开、粘贴 | `Ctrl + O`、`Ctrl + V`，也可拖入图片 |
| 定位字位 | 点击结果或按左右方向键 |
| 修订、撤销 | 点候选或输入一个字后回车，`Ctrl + Z` 撤销 |
| 复制全文 | `Ctrl + C`，包含修订和换行 |
| 查看原图 | 滚轮缩放，拖动平移，双击恢复 |

Windows 自适应路径尝试微软雅黑、宋体、黑体，字号 16–24 px，方形色块 3–8 px。保留原 21 px 微软雅黑与 7 px 色块匹配路径。

</details>

<details>
<summary><b>macOS 和 Linux 预览版</b></summary>

- macOS 按芯片选择 Apple Silicon 或 Intel。解压后打开 `MosaicReader.app`。仅做本地签名，未经 Apple 公证，系统可能阻止首次打开。
- Linux 需要 X11 或 XWayland 及中文字体。Ubuntu 可运行 `sudo apt install fonts-noto-cjk`。解压 tar.gz 后运行 `./MosaicReader`。
- 打开对应压缩包中的 `sample.png`，预期为「春天到了去看海」。图片上限为 1600 万像素。可以用环境变量 `MOSAIC_FONT` 指定本地中文字体。
- v0.3.1 没有移植 Windows 的 GDI、旧版回退、拖放及粘贴图片功能。表中的 Windows 结果不适用于这些版本。[新版源码](desktop)增加了多语言界面，并把单个输入文件限制为 64 MiB。

</details>

## 本地运行与构建

网页使用原生 JavaScript 模块。克隆仓库后，在根目录运行以下命令，访问 [本机页面](http://127.0.0.1:8000/)。无需 npm 构建。

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

Windows 在仓库根目录执行下方命令。构建使用 .NET Framework 的系统编译器，默认生成 `MosaicReader.exe`。可给 `build.cmd` 传入自定义 EXE 输出路径。第二条命令使用 Python 打包，普通使用无需 Python。

```bat
src\build.cmd
python src\package-windows.py MosaicReader.exe dist
```

macOS 与 Linux 需 .NET 10 SDK。在对应架构上运行 `bash desktop/package.sh osx-arm64`，也可换用 `osx-x64`、`linux-x64`、`linux-arm64`。Linux 构建测试还需要 xvfb 和 xauth。详见[构建工作流](.github/workflows/desktop.yml)。

## 参与项目

欢迎提交[可复现的问题](https://github.com/Shiaoming123/MosaicReader/issues)。请附操作系统、字体、图片原始尺寸、色块大小、预期文字和实际结果。建议使用合成图复现，避免发送含私人信息的截图。算法改动请同时报告误读、拒识和耗时变化。

相关研究包括 [UnPixel](https://github.com/oioio-space/unpixel)、[Unredacter](https://github.com/bishopfox/unredacter) 和 [Depix](https://github.com/spipm/Depixelization_poc)。[路线图](docs/roadmap.md)讨论本机小模型、可选 API 和其他语种。[Rust 与 C# 的对照](bench/results.md)单独测量了候选评分循环。

项目自有代码采用 [Apache License 2.0](LICENSE)，版权声明见 [NOTICE](NOTICE)。字体、FreeType、jieba 数据和其他依赖保留各自的[第三方许可](THIRD_PARTY.md)。
