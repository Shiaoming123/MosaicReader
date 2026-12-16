# MosaicReader

**在本机推测马赛克截图中的中文，并逐字核对。**

简体中文 · [English](README.en.md)

## macOS 和 Linux 预览版

[下载 v0.3.1](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.1) · 两个平台均提供 ARM64 和 x64，已包含 .NET 运行时。

- macOS 请按芯片选择 Apple Silicon（osx-arm64）或 Intel（osx-x64），解压后打开 MosaicReader.app。仅本地签名，未经 Apple 公证，系统可能阻止首次启动。
- Linux 需图形桌面（X11 或 XWayland）及中文字体。Ubuntu 可运行 `sudo apt install fonts-noto-cjk`，解压 tar.gz 后进入目录运行 `./MosaicReader`。
- 点击“打开图片”，选择压缩包里的 sample.png，预期为“春天到了去看海”。可编辑结果、选择候选字和复制全文。只处理不超过 1600 万像素的图片。
- 默认匹配 macOS 中文字体或 Linux Noto CJK，可用环境变量 `MOSAIC_FONT` 指定本机中文字体文件。字体不一致可能导致误识别或无结果，包括下方的 Windows 样图。Windows 的 GDI 和旧版回退算法、拖放及粘贴图片功能未移植。
- 源码构建需 .NET 10 SDK，在对应架构上运行 `bash desktop/package.sh osx-arm64`（按需替换为 osx-x64、linux-x64 或 linux-arm64）。Linux 构建测试另需 xvfb 和 xauth。

## Windows 预览版

Windows x64 · 离线处理 · 简体中文识别 · 实验性自动适配

MosaicReader 通过渲染候选文字、模拟相同的均值马赛克，再比较色块来寻找可能的原文。适合研究打码文字的信息泄露，以及核对自己有权查看的截图。图片质量和字体匹配会明显影响结果，输出应逐字检查。

[下载 Windows x64 预览版](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.3.0) · [Sample PNG](docs/sample.png) · [Tests](docs/evaluation.md)

![MosaicReader — zh](docs/zh.png)

[快速开始](#快速开始) · [适用范围](#适用范围) · [识别原理](#识别原理) · [构建](#从源码构建) · [扩展计划](docs/roadmap.md)

## 你可以做什么

- 打开、拖入或粘贴截图，在本机完成识别。
- 自动试探马赛克网格、字体、字号和文字位置。
- 点击识别文字，定位原图对应色块，检查逐字候选。
- 选择候选或手动改字，撤销修改，复制修订后的全文。
- 查看初始像素候选和匹配误差，保留判断依据。
- 切换简体中文和英文界面。

**界面语言和识别语种是独立功能。当前识别字集与词频主要面向简体中文。**

## 快速开始

1. 从本仓库的 Releases 下载 Windows x64 压缩包。
2. 将完整压缩包解压到一个目录，保留 `MosaicReader.exe` 与 `freetype.dll` 的相对位置。
3. 运行 `MosaicReader.exe`，打开一张原尺寸 PNG 截图。
4. 点击结果中的字核对候选，需要时修改后复制全文。

运行环境为 Windows x64、.NET Framework 4.8，以及本机安装的相关中文字体。普通使用无需 Python、显卡或联网。发布包未签名。

| 操作 | 用法 |
| --- | --- |
| 打开图片 | 打开按钮或 `Ctrl + O` |
| 粘贴图片 | 粘贴按钮或 `Ctrl + V` |
| 核对字位 | 点击文字，或使用左右方向键 |
| 修订 | 点击候选，或输入一个字后确认 |
| 撤销 | 撤销按钮或 `Ctrl + Z` |
| 复制全文 | 复制按钮或 `Ctrl + C`，包含当前修订和原始换行 |
| 查看原图 | 滚轮缩放、拖动平移、双击恢复 |

复制会写入 Windows 剪贴板。截图和修订保留在当前进程内，关闭窗口前请复制需要的结果。

## 适用范围

自动适配属于实验功能。以下是搜索范围，不代表其中每个组合都能正确识别。

| 项目 | 当前范围 |
| --- | --- |
| 文字 | 浅底深色、横排、以简体中文为主 |
| 字体 | 本机微软雅黑、宋体、黑体 |
| 字号 | 16–24 像素 |
| 色块 | 3–8 像素的方形均值马赛克 |
| 兼容路径 | 原有 21 像素微软雅黑、7 像素色块匹配 |
| 界面 | 简体中文、英文 |

优先使用未缩放的 PNG，将无关界面裁掉。JPEG 压缩、截图二次缩放、模糊、非均值滤镜、未知字体和混合排版可能导致误读或拒绝识别。纯色覆盖不能通过这套像素匹配恢复。

通顺的句子仍可能有错字。匹配误差是模拟色块与观测色块的差异，不能换算为正确率。词频排序可能改变像素首选，逐字候选可供复核。

## 识别原理

```mermaid
flowchart LR
    A[原尺寸截图] --> B[检测色块网格和文字行]
    B --> C[搜索字体、字号和位置]
    C --> D[候选字渲染与模拟打码]
    D --> E[跨字色块匹配与词频排序]
    E --> F[推测文字和候选]
    F --> G[人工核对与修订]
```

网格和字符宽度不必整除。自适应路径按整行坐标计算字形覆盖范围，相邻字符共同解释跨界色块。词频提供相邻字的排序信息，当前版本没有附带大语言模型或自动下载模型。

### 结果与测试

12 条留出短句、两种绘制方式，共 24 张合成 PNG。测试条件接近内置渲染器，不能代表任意聊天截图。

| Renderer | Exact / 整句正确 | CER / 字符错误率 | Median |
|---|---:|---:|---:|
| Pillow | 12/12 | 0% | 160 ms |
| Windows | 11/12 | 2.30% | 824.5 ms |

[评测方法与失败样例 / Evaluation](docs/evaluation.md) · [Rust vs C#](bench/results.md)

## 从源码构建

在 Windows x64 上准备 .NET Framework 4.8，进入仓库根目录后执行。

```bat
src\build.cmd
```

构建使用系统 C# 编译器，生成根目录下的 `MosaicReader.exe`。`freetype.dll` 用于自适应路径的字形渲染，系统字体文件由 Windows 提供。词频数据已随源码提供，普通构建无需重新生成。

词频来源为 [jieba](https://github.com/fxsjy/jieba) 词典。程序使用预处理的字频和相邻字频数据，尚未集成 jieba 分词运行时。依赖说明见 [jieba 许可证](LICENSE-jieba.txt) 和 [FreeType 许可证](FTL.txt)。[第三方说明](THIRD_PARTY.md)。项目自身尚未指定开源许可证。

## 常见问题

**为什么换一张图就读不准？** 字体渲染、裁边、字间距和打码算法都会改变色块。先保留原始尺寸，减少额外压缩，再检查识别出的参数和逐字候选。

**能识别英语、日语或繁体中文吗？** 当前字集和词频主要面向简体中文。其他文字需要增加字形、语言排序与独立测试，英文界面不等于英文识别已完成。

**能做网页或在线服务吗？** 可以规划，当前交付是 Windows 桌面程序。浏览器本地处理和服务器上传识别各有成本，方案见 [扩展计划](docs/roadmap.md)。

**能加入本地模型吗？** 可以让小模型在像素候选之间排序，并对完整句子重新打码验证。当前没有内嵌模型，扩展方向和验收条件见 [扩展计划](docs/roadmap.md)。

## 参考与贡献

相关研究包括 [UnPixel](https://github.com/oioio-space/unpixel), [Unredacter](https://github.com/bishopfox/unredacter) 和 [Depix](https://github.com/spipm/Depixelization_poc)。它们展示了通过渲染对照研究像素化文字的方法。README 的信息组织参考了 [LocalSend](https://github.com/localsend/localsend) 的下载、使用、构建和贡献分区。

欢迎提交可复现的问题。请附系统版本、字体、截图原尺寸、已知打码方式、实际与预期结果。尽量用合成句子重现，先检查附件是否含私人内容。识别算法的改进请同时提供失败样例和独立测试结果。
