# 扩展计划 / Roadmap

以下内容是工程方向，尚未实现。当前版本是 Windows 离线桌面程序，识别能力以仓库中的实测记录为准。

These are proposed engineering directions. They are not implemented features. Current capability is defined by measured results for the Windows offline application.

## 识别与评估 / Recognition and evaluation

| 优先级 / Priority | 方向 / Direction | 验收方式 / Acceptance |
| --- | --- | --- |
| 1 | 更多字体、字重、字号与抗锯齿 / More fonts, weights, sizes, and rendering modes | 按字体与打码方式分别统计字符错误率 / Report character error rate by font and pixelation method |
| 1 | 整行几何、裁切偏移与跨字色块 / Whole-line geometry, crop offsets, and shared blocks | 固定未参与调参的文本与渲染器 / Use held-out text and rendering implementations |
| 1 | 明确拒识 / Explicit rejection | 测量未知字体、压缩与覆盖的错误接收 / Measure false acceptance for unknown fonts, compression, and coverage |
| 2 | 词级搜索和更长上下文 / Word search and longer context | 保留罕见姓名、数字与乱码对照 / Include rare names, numbers, and nonsense strings |
| 3 | 更多语种 / More languages | 每种文字单独字集、字体和验收集 / Separate glyphs, fonts, and tests for each script |

英文比例字体需要处理变宽字符和空格。日文需要覆盖假名与汉字组合，繁体中文需要完整字集与当地词频。直接切换界面翻译无法提供这些能力。

Proportional English text needs variable character widths and spaces. Japanese needs kana and kanji combinations. Traditional Chinese needs suitable character coverage and regional statistics. Translating the interface does not provide these capabilities.

## 分词与小模型 / Segmentation and small models

字频可以用词级搜索、字符 n-gram 或更长上下文模型增强。[jieba](https://github.com/fxsjy/jieba) 可作为词典与分词研究起点。短句和生僻词需要回退到字级候选，模型排序应可关闭，并与纯像素排序分别评估。

Word-level search, character n-grams, or a longer-context model could extend character statistics. [jieba](https://github.com/fxsjy/jieba) is a possible starting point for dictionary and segmentation experiments. Short fragments and rare words need character-level fallback. Evaluate model-assisted and pixel-only ranking separately.

小型分类模型可以预估字体、字号和候选字，减少全字库搜索。训练集需要覆盖字体、网格、背景和不同渲染器，并在未见字体上测试。可以研究 [ONNX Runtime](https://github.com/microsoft/onnxruntime) 作为本地推理运行时。

A small classifier could propose font, size, or character candidates and reduce exhaustive search. Train on multiple fonts, grids, backgrounds, and renderers, then evaluate unseen fonts. [ONNX Runtime](https://github.com/microsoft/onnxruntime) is a possible local inference runtime.

本地语言模型可以通过 [llama.cpp](https://github.com/ggml-org/llama.cpp) 等运行时作为可选组件。先测小型量化模型能否改善候选排序，再决定体积。模型应对像素支持的候选打分，整句重新渲染打码后验证。验收同时报告准确率、峰值内存、首次加载和识别耗时，并保留无模型运行方式。模型许可证与下载大小单独说明。

A local language model could be an optional component through a runtime such as [llama.cpp](https://github.com/ggml-org/llama.cpp). First measure whether a small quantized model improves candidate ranking. Rank pixel-supported alternatives, then verify the full sentence by rendering and pixelating it again. Report accuracy, peak memory, loading time, and latency. Keep a model-free path and document model licensing and download size separately.

## 网页与服务 / Web and service options

| 方案 / Option | 场景 / Use case | 需要完成 / Required work |
| --- | --- | --- |
| 浏览器本地 / Browser-local | 图片留在设备 / Keep images on the device | WebAssembly 核心、字体选择与内存限制 / WebAssembly core, font selection, and memory bounds |
| 自托管服务 / Self-hosted service | 多设备共享算力 / Share compute across devices | API、队列、认证、取消、请求限制 / API, queue, authentication, cancellation, request bounds |
| 公共服务 / Public service | 无需安装访问 / Access without installation | 上传处理与日志策略、容量成本、滥用控制 / Image and logging policies, capacity and cost, abuse controls |

WinForms 和 Windows 字体渲染不能直接放进浏览器。可研究独立的匹配核心和 FreeType WebAssembly 渲染。先在同一数据集证明输出一致，再规划部署。公共服务还需要带宽、并发与 CPU 时间测量，现阶段不承诺托管价格或容量。

WinForms and Windows rendering cannot run directly in a browser. A browser version could use a separate matching core and a FreeType WebAssembly renderer. Establish output consistency on the same dataset before deployment. A public service also needs measured bandwidth, concurrency, and CPU costs. Hosting price and capacity are not established.

## 研究参考 / Related work

- [Unredacter](https://github.com/bishopfox/unredacter) — 候选渲染与打码比较 / Render and compare candidate text.
- [Depix](https://github.com/spipm/Depixelization_poc) — 像素化截图明文恢复研究 / Plaintext recovery research.
- [Transformers.js](https://github.com/huggingface/transformers.js) — 浏览器模型推理研究 / Browser model inference research.

引入依赖或直接复用代码之前，应核对具体版本的许可证、平台与体积。链接说明研究方向，不表示已经集成或测得收益。

Check the selected version's license, platforms, and size before adding a dependency or reusing code. These links describe research directions, not integrations or measured gains.
