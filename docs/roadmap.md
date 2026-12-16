# 识别路线图 / Recognition roadmap

v0.5 提供八种浏览器识别模式、五种 Windows 识别模式和五种界面语言。网页支持逐行对比、临时词表和撤销。公开网页及 Windows 包无需模型。源码另提供可选的[本机 Ollama 启动器](local-model.md)，只有用户预览并确认后才发送候选文字。

v0.5 adds mixed-width lines and three proportional alphabets in the browser, plus four experimental Windows modes. The [multilingual evaluation](multilingual.md) separates matched and independent renderers. The public site and Windows ZIP remain model-free. A separate Python launcher supports optional, confirmed requests to a loopback Ollama service.

[v0.5.1 渲染适配实测 / Renderer tests](gdi.md) · [网页实测 / Web](browser.md) · [桌面实测 / Desktop](evaluation.md) · [挑战集 / Challenge](../tests/challenge.md)

## 先解决哪些误差 / Where to improve first

| 观察 / Finding | 下一步 / Proposed work | 检验 / Validation |
|---|---|---|
| v0.5.1 已能匹配三种常规字体的 GDI 文字 / GDI matching covers three regular faces | 分开检验缩放、不同显示设置和更多字体 / Isolate scaling, display settings and other fonts | 用可公开的跨设备样本按来源统计误读、拒识和耗时 / Compare wrong readings, rejections and latency across devices with shareable samples |
| Windows 与浏览器对小字号黑体有分歧 / Small SimHei glyphs differ | 比较字体栅格、字宽和基线偏移 / Compare rasterization, advances and baseline offsets | 在新生成的句子上按字体、字号报告 CER 和拒识 / Measure CER and rejections on fresh sentences |
| 有些输入给出通顺的错字 / Plausible text can be wrong | 比较候选间距和整行残差，允许保留空位 / Compare score margins and line residuals, allow abstention | 测未知字体、JPEG、纯色覆盖及相似字的误接受 / Test false accepts on unfamiliar fonts, JPEG, opaque fills and confusable text |
| 带空格的韩语和比例英文仍有拒识 / Spaced Korean and proportional Latin can be rejected | 分开测单音节、窄字开头和小字号，用独立渲染器复测新字母表 / Isolate short words, narrow initials and small text, then test alphabets across renderers | 冻结新句子，分别报告各语种误读、拒识和耗时 / Use fresh text and report errors, rejections and time per script |

公开的 24 张挑战图现在可以逐张重跑。它们适合做回归测试。以后修改算法，需要重新收集未参与开发的样例，报告成功、误读和拒识。否定词、人名、日期与数字应单列，因为一处误读就可能改变意思。

The 24 public challenge images can now be replayed. Future changes need new held-out images, including negation, names, dates and numbers. Report correct readings, mistakes and rejections separately.

## 让上下文帮忙 / Context assistance

1. **先测候选覆盖率。** 如果正确字符没有进入候选表，排序模型不能选出它。分别报告纯像素首选、前 5、前 10 和使用词频后的整句结果。保留原始候选和手动撤销。
2. **先试小词典和字符模型。** 用相邻字、词边界或字符 n-gram 评分，与现有 [jieba](https://github.com/fxsjy/jieba) 派生统计比较。生僻词和短句保留逐字路径。对候选句重新渲染并打码，检验上下文改动是否仍符合图像。
3. **测量本机模型的净收益。** v0.5 已用本机模拟服务核验候选预览、逐次确认、取消、异常返回和撤销。下一步在多种读法都通过图像检查的真实样例上，用已安装的本地模型测量首次加载、内存峰值、耗时、纠错数和误改数。公开网页和离线包继续保持轻量。
4. **远程 API 单独选择。** 若以后增加，默认关闭。发送前逐次预览所选文本、接收服务及可能费用。只接收已有候选的有效序号，超时、越界或改变图像证据时保留原结果。候选文字也可能泄露信息。静态站不包含共享密钥，不自动上传截图、字体或完整文本。

Measure candidate recall before reranking. Compare character statistics, segmentation and small models against a pixel-only baseline. The loopback integration has been tested with a stub. Measure corrections and regressions with a real local model before claiming any accuracy benefit. Any future remote service would need explicit opt-in, a preview of the outgoing text, a clear destination and a bounded selection from existing candidates. No remote model integration is active.

## 速度与跨平台 / Performance and portability

[Rust 与 C# 测试](../bench/results.md)中，Rust 在候选评分循环的中位用时低约 8.2%。测量不含字形渲染、参数搜索、UI 和启动。先用更细的计时定位热点，再评估原生或 WebAssembly 模块。只有端到端收益稳定、输出一致、下载体积和内存合理，才值得切换。

The [Rust microbenchmark](../bench/results.md) measured a single scoring loop. Profile full jobs before adopting native or WebAssembly kernels. Check output parity, jobs per second, cancellation latency, cold start, peak memory and download size on the same inputs.

## 相关研究 / Related work

[UnPixel](https://github.com/oioio-space/unpixel) · [Unredacter](https://github.com/bishopfox/unredacter) · [Depix](https://github.com/spipm/Depixelization_poc) · [ONNX Runtime](https://github.com/microsoft/onnxruntime) · [Transformers.js](https://github.com/huggingface/transformers.js)

这些链接用于比较方法和评估工具。已随产品分发的依赖见 [第三方说明](../THIRD_PARTY.md)。

See [third-party notices](../THIRD_PARTY.md) for the components actually distributed with this project.
