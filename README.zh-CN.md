<div align="center">

# MosaicReader

[![在线体验](docs/badges/web.svg)](https://shiaoming123.github.io/MosaicReader/) [![Windows 预览版 v0.5.0](docs/badges/release.svg)](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.0) [![桌面构建状态](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml/badge.svg?branch=main)](https://github.com/Shiaoming123/MosaicReader/actions/workflows/desktop.yml) [![Apache 2.0 许可](docs/badges/license.svg)](LICENSE)

**把候选字也打一次马赛克，看看哪一个更像。**

[浏览器里试一张](https://shiaoming123.github.io/MosaicReader/) · [Windows 下载](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.0) · [macOS / Linux](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.2) · [逐张看实测](https://shiaoming123.github.io/MosaicReader/#results)

[English](README.md) · 简体中文

[![进入 MosaicReader 网页版。马赛克之下，还剩多少信息？](docs/assets/preview.png)](https://shiaoming123.github.io/MosaicReader/)

</div>

MosaicReader 在你的设备上推测规则马赛克中的文字。它试着找出字体、字号和色块位置，再把候选文字渲染、打码，和截图逐块比较。你可以点开任意一个字，核对原图、替换候选、撤销，最后复制修订结果。

**第一次用，建议先试[这个例子](https://shiaoming123.github.io/MosaicReader/#case-20)。** 同一张图，Windows 读出了「周未然打算周末出门」，测试用的浏览器却把「周」读成了「芮」。你可以看见每一个错字，也可以用自己的设备再跑一次。

## 从一张图开始

| 入口 | 适合的场景 | 准备工作 |
|---|---|---|
| [网页版](https://shiaoming123.github.io/MosaicReader/) | 快速试用、框选文字、手动指定字体或色块 | 使用新版浏览器，无需账户或 API 密钥 |
| [Windows x64 · v0.5.0](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.0) | 五种离线识别模式，使用 Windows 本机字体 | 解压约 1.53 MiB 的 ZIP，保留同目录的 `freetype.dll` |
| [macOS / Linux · v0.5.2](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.2) | 使用本地字体，支持五种离线识别模式 | 按平台选择 ARM64 或 x64，运行时已随包提供 |

1. 在[首页](https://shiaoming123.github.io/MosaicReader/)选「识别文字」。比如下图选日语。拖入原尺寸 PNG，或者在[交互样例](https://shiaoming123.github.io/MosaicReader/#demo)切换三种色块大小，拖动滑块对比打码前后。
2. 点击「用这张图实际识别」，让程序读取打码后的像素。只有简体中文样例会预选字体。没找到文字时，可以先框选一行，再试试指定原始字体。
3. 点选结果里的字，核对左侧色块和候选字。图里「出発は12時です」的两个数字都比汉字窄，选中「時」后，左侧仍能定位到相应区域。

[![日语与半角数字混排，选中「時」后核对色块与候选](docs/assets/mixed.png)](https://shiaoming123.github.io/MosaicReader/)

## 能识别哪些文字

界面可以切换简体中文、繁體中文、English、日本語、한국어。图片里的文字要另行选择，简体中文以外的模式仍在实验中。

| 识别模式 | 网页 v0.5.1 | Windows v0.5.0 | macOS / Linux v0.5.2 |
|---|:---:|:---:|:---:|
| 简体中文 | ✓ | ✓ | ✓ |
| 繁体中文、日语、韩语、等宽英文 | ✓ | ✓ | ✓ |
| 比例拉丁字母（含部分重音字母）、俄语 / 乌克兰语、现代希腊语 | ✓ | — | — |

网页也能尝试处理中日韩文字夹杂数字、字母和空格的短句，需要本机有相符的字体。如果有多种读法能匹配色块，展开「逐行匹配详情」就能对比差异。在词表里每行写一个词，可以把含这个词的候选排到前面。只有点选后才会改动结果，整行和单字都能撤销。

## 它能读对多少

**网页版现在能自动适配 Windows GDI 绘制的文字。** 原来 36 张 TextRenderer 合成图在 v0.5.0 全部拒识，[v0.5.1](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.1) 回归测试全部读对。每版各跑两轮，这组图的等待时间中位数从 **1,976 毫秒降到 327 毫秒**。第一批新留的 54 句中，GDI 首次测试读对 49 句，误读 1 句，拒识 4 句。我们根据这批失败样本改进了字距和连写处理。

随后固定识别代码，另用 **54 条新句子** 在 Windows 的 Chromium 151 上盲测。俄语与乌克兰语、现代希腊语、比例拉丁字母各 18 句。三行重复使用同一批文字，只选择识别语种，字体、字号、方格和绘制方式均自动判断。新一批 GDI 图的耗时中位数为 **404 毫秒**。

| 来源 | 正确 | 其余结果 |
|---|---:|---|
| Windows GDI | **54/54** | 无 |
| CSS 截图 | 53/54 | 1 句拒识 |
| Canvas | 52/54 | 1 句误读，1 句拒识 |

以上使用原尺寸合成图，常规字体 Arial、Segoe UI 或 Calibri，字号 18–24 px，均值色块边长 3–5 px。真实截图的结果可能不同。其中一张 Canvas 图把乌克兰语的 `п` 读成了 `н`。[查看两轮实测、误读和耗时](docs/gdi.md)。

可以保存[这张 GDI 样图](docs/assets/gdi-example.png)，在[网页版](https://shiaoming123.github.io/MosaicReader/)选「拉丁字母 · 比例」，按原尺寸导入。展开「逐行匹配详情」可以看到 GDI 标记。下图展示了另一个容易读错的例子，原文是 `Où`，首选却是 `Oú`。点「采纳」可以换回正确的整句。

![法语重音误读时，网页同时列出首选和可手动采纳的候选](docs/assets/gdi-review.png)

### 早期网页版本对比

下表保留 v0.4 和 v0.5.0 的回归测试。48 张 Canvas 图中有 40 张使用新旧版本共有的模式。32 张 GDI 图覆盖繁中、日语、韩语和等宽英文。表内 v0.5.0 未读对的图均被拒识。

| 网页回归图 | v0.4 | v0.5.0 |
|---|---:|---:|
| Canvas · 共有模式 | 17/40 | **38/40** |
| GDI · 四种模式 | 27/32 | **31/32** |
| Canvas · 比例拉丁字母 | — | **8/8** |

在新旧版本都能测试的 40 张图上，每版各跑两轮，从导入到给出结果或拒识的耗时中位数从 **1.87 秒降到 1.01 秒**，缩短约 46%。新版最慢一张用时 3.69 秒。这是单台电脑上的合成图测试，换字体、设备或图片质量，结果都会变。

[按语种查看速度、结果和失败案例](docs/multilingual.md) · [复现测试](tests/README.md) · [Windows 各语种测试](tests/NativeScripts.md)

### 逐张复看 24 张简体中文图

我们用 Windows TextRenderer 生成了 24 张简体中文图片，共 201 个字位。三种字体各 8 张，字号 16–24 像素，均值色块边长 3–8 像素。每次都让程序自己估计参数，记录未经修订的输出。

| 同一批输入 | 微软雅黑 | 宋体 | 黑体 | 整句正确 | 读错 / 拒识 | 字符错误率 |
|---|---:|---:|---:|---:|---:|---:|
| Windows v0.3.0 | 8/8 | 8/8 | 5/8 | 21/24 | 2 / 1 | 9.95% |
| **Windows v0.4.0** | **8/8** | **8/8** | **8/8** | **24/24** | **0 / 0** | **0%** |
| 网页 v0.4 · Chromium 151 | 8/8 | 8/8 | 3/8 | 19/24 | 2 / 3 | 15.92% |

网页图集保留了 v0.4 的原始记录。v0.5 在 Windows 和浏览器上重跑，正确、误读和拒识数量均保持一致。浏览器最容易出错的仍是小字号黑体。[查看正确识别「修」的核对界面](docs/assets/workspace.png)。

[![24 张图的实测。浏览器未能准确读出 5 张黑体图，点开可逐张检查](docs/assets/proof.png)](https://shiaoming123.github.io/MosaicReader/#case-20)

| 逐张重试 | 真实输入条件 | 已知原文 | 浏览器初始输出 |
|---|---|---|---|
| [06 · 读对](https://shiaoming123.github.io/MosaicReader/#case-06) | 微软雅黑 21 px，7 × 7 | 木匠正在修纸风筝 | 木匠正在修纸风筝 |
| [20 · 误读](https://shiaoming123.github.io/MosaicReader/#case-20) | 黑体 19 px，6 × 6 | 周未然打算周末出门 | **芮**未然打**蓉吉**末**绂**门 |
| [17 · 拒识](https://shiaoming123.github.io/MosaicReader/#case-17) | 黑体 16 px，3 × 3 | 这张票不能再使用 | 未返回文字 |

**这组数据只说明受控条件下的表现。** 文字为合成短句，字体与开发环境相近。换成 Pillow 绘制的另一组 12 张图，同一浏览器只读对了 6 张。拒识的正例按整句缺失计入字符错误率。没有真实原文的私人截图不参与计分。

- 从 v0.3 到 v0.4，同机按相同顺序运行，Windows 识别引擎的单图耗时中位数从 911.5 ms 降到 594 ms，约少 35%。这里不含程序启动和文件解码。
- 网页 v0.4 从导入到显示结果的中位数为 920 ms，已完成页面资源加载。这一计时包括图片解码、界面更新和测试工具开销。
- 另有 40 张回归图。Windows 发布包读对了 36 张文字图，4 张干扰图均未返回文字。浏览器在同组中读对 27 张文字图，4 张干扰图也均未返回文字。

[Windows 评测](docs/evaluation.md) · [浏览器评测](docs/browser.md) · [挑战集与复现方法](tests/challenge.md) · [回归测试](tests/README.md)

## 色块里还剩下什么

一个 24 × 24 像素的字，如果每 6 × 6 像素取一次平均，就只剩 16 个数。黑色笔画覆盖得多的地方，色块通常更暗。试着把「宁」「字」「守」分别做同样处理，就能看到它们的差异。

[![选择「宁」「字」「守」，比较模拟色块和样本之间的亮度差](docs/assets/how.png)](https://shiaoming123.github.io/MosaicReader/#how)

实际截图更复杂。一个色块可能跨过两个字，文字起点也很少刚好落在网格线上。识别器先找规则网格，再搜索字形、字号和位置，最后对整行的相邻字一起评分。简体中文可以借助从 [jieba](https://github.com/fxsjy/jieba) 词典提取的统计数据。网页里标记小圆点的字还可查看上下文建议，自行决定是否采纳。

**读起来通顺也可能是错的。** 匹配误差描述像素差异，无法换算成正确概率。二次缩放、JPEG 压缩、未知字体、模糊和过粗色块都可能导致误读或拒识。纯色覆盖没有可供这套方法比较的字形信息。

## 数据留在哪里

网页首次打开会加载本站的程序、字体、词频和公开测试图。你选的截图和本机字体文件在当前浏览器处理。应用只把界面语言偏好写入本地存储。复制结果会写入系统剪贴板。[断网测试](docs/browser.md)覆盖了导入、识别、修改和样例重试，测试期间没有新增 HTTP 请求。刷新网页仍可能需要联网。

**本机模型辅助**只在自行运行[源码里的 Python 启动器](docs/local-model.md)时提供。已装好 Ollama 和本地模型的用户，可以运行 `python -B tools/local_model.py --model YOUR_LOCAL_MODEL`。每次预览接收地址和候选句，确认后才会把列出的候选文字发给本机服务。模型只能建议一个序号，是否采纳由你决定。处理敏感文字前请核实 Ollama 的联网设置。GitHub Pages 和 Windows 预览包均不连接模型。

Windows 版可完全离线运行。两个版本都不需要显卡、模型文件或云端账号。仅检查有权查看的图片。分享截图时，建议用不透明色块覆盖敏感内容，导出不带原始图层的图片并重新打开检查。

## 桌面版

<details>
<summary><b>Windows 使用说明与快捷键</b></summary>

运行环境为 Windows x64、.NET Framework 4.8 和对应的系统字体。预览包未签名，可对照发布页的 `SHA256SUMS.txt` 校验 ZIP。运行 `MosaicReader.exe`，在简体中文模式下打开随包的 [sample.png](docs/sample.png)，预期可以读到三行文字，第一行为「春天到了去看海」。

顶部选择图片中的文字，右下角选择界面语言。也可查看[之前的三行简体中文样例](docs/zh.png)。

![Windows v0.5 使用 Malgun Gothic 识别韩语合成句子](docs/assets/windows-ko.png)

| 操作 | 用法 |
|---|---|
| 打开、粘贴 | `Ctrl + O`、`Ctrl + V`，也可拖入图片 |
| 定位字位 | 点击结果或按左右方向键 |
| 修订、撤销 | 点候选或输入一个字后回车，`Ctrl + Z` 撤销 |
| 复制全文 | `Ctrl + C`，包含修订和换行 |
| 查看原图 | 滚轮缩放，拖动平移，双击恢复 |

简体中文自适应模式尝试微软雅黑、宋体、黑体，字号 16–24 px，方形色块 3–8 px。保留原 21 px 微软雅黑与 7 px 色块匹配路径。其他模式有各自的[字体和校验方法](tests/NativeScripts.md)。

</details>

<details>
<summary><b>macOS 和 Linux 预览版</b></summary>

- macOS 按芯片选择 Apple Silicon 或 Intel。解压后打开 `MosaicReader.app`。仅做本地签名，未经 Apple 公证，系统可能阻止首次打开。
- Linux 需要 X11 或 XWayland 及对应语种的字体。Ubuntu 可运行 `sudo apt install fonts-noto-cjk fonts-dejavu-core`。解压 tar.gz 后运行 `./MosaicReader`。
- 打开图片前选择识别模式。繁中、日语、韩语、等宽英文分别对应包内的 `sample-tw.png`、`sample-ja.png`、`sample-ko.png`、`sample-latin.png`。界面语言独立设置。同字体样图只验证流程，跨字体准确率需要另测。
- 打开对应压缩包中的 `sample.png`，预期为「春天到了去看海」。图片上限为 1600 万像素。可以用环境变量 `MOSAIC_FONT` 指定对应的本地字体。
- v0.5.2 没有移植 Windows 的 GDI、旧版回退、拖放及粘贴图片功能。表中的 Windows 结果不适用于这些版本。字体不匹配时可能没有结果。每个文件最大 64 MiB。按 Alt + L 可切换界面语言。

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
