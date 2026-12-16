# 识别路线图 / Recognition roadmap

v0.4 已经提供浏览器本地处理、Windows 离线识别和五种界面语言。浏览器的简体中文词频辅助可以关闭。当前没有云端推理、账户、API 密钥、内嵌大模型或模型下载器。

v0.4 ships browser-local processing and a Windows preview with five interface languages. The browser supports optional Chinese frequency hints. It uses no hosted inference, API key, model download, or bundled LLM.

[网页实测 / Web](browser.md) · [桌面实测 / Desktop](evaluation.md) · [挑战集 / Challenge](../tests/challenge.md)

## 先解决哪些误差 / Where to improve first

| 观察 / Finding | 下一步 / Proposed work | 检验 / Validation |
|---|---|---|
| Windows 与浏览器对小字号黑体有分歧 / Small SimHei glyphs differ | 比较字体栅格、字宽和基线偏移 / Compare rasterization, advances and baseline offsets | 在新生成的句子上按字体、字号报告 CER 和拒识 / Measure CER and rejections on fresh sentences |
| 有些输入给出通顺的错字 / Plausible text can be wrong | 比较候选间距和整行残差，允许保留空位 / Compare score margins and line residuals, allow abstention | 测未知字体、JPEG、纯色覆盖及相似字的误接受 / Test false accepts on unfamiliar fonts, JPEG, opaque fills and confusable text |
| 不同语种的字形和分词方式不同 / Scripts need distinct assumptions | 增加英文比例字体，扩展假名与汉字混排、韩文空格、繁体词频 / Evaluate variable advances, mixed scripts, Korean spacing and regional word statistics | 每种书写系统单独制图、留出和发布数据 / Publish separate fixtures and holdouts per script |

公开的 24 张挑战图现在可以逐张重跑。它们适合做回归测试。以后修改算法，需要重新收集未参与开发的样例，报告成功、误读和拒识。否定词、人名、日期与数字应单列，因为一处误读就可能改变意思。

The 24 public challenge images can now be replayed. Future changes need new held-out images, including negation, names, dates and numbers. Report correct readings, mistakes and rejections separately.

## 让上下文帮忙 / Context assistance

1. **先测候选覆盖率。** 如果正确字符没有进入候选表，排序模型不能选出它。分别报告纯像素首选、前 5、前 10 和使用词频后的整句结果。保留原始候选和手动撤销。
2. **先试小词典和字符模型。** 用相邻字、词边界或字符 n-gram 评分，与现有 [jieba](https://github.com/fxsjy/jieba) 派生统计比较。生僻词和短句保留逐字路径。对候选句重新渲染并打码，检验上下文改动是否仍符合图像。
3. **按需连接本机模型。** 可以先验证桌面端调用本机运行的 [Ollama](https://docs.ollama.com/api/openai-compatibility) 或 [llama.cpp](https://github.com/ggml-org/llama.cpp)。保留不依赖模型的发行包。对模型单独记录首次加载、内存峰值、耗时、净纠错数和误改数。
4. **远程 API 单独选择。** 若以后增加，默认关闭。发送前逐次预览所选文本、接收服务及可能费用。只接收已有候选的有效序号，超时、越界或改变图像证据时保留原结果。候选文字也可能泄露信息。静态站不包含共享密钥，不自动上传截图、字体或完整文本。

Measure candidate recall before reranking. Compare character statistics, segmentation and small models against a pixel-only baseline. Validate changes by rendering the chosen text back into the grid. An optional local model could run outside the core download. A future remote service would require an explicit opt-in, a preview of the outgoing text, a clear destination and a bounded selection from existing candidates. Validate its response, preserve the original estimate and never ship a shared secret in static assets. No API integration is active.

## 速度与跨平台 / Performance and portability

[Rust 与 C# 测试](../bench/results.md)中，Rust 在候选评分循环的中位用时低约 8.2%。测量不含字形渲染、参数搜索、UI 和启动。先用更细的计时定位热点，再评估原生或 WebAssembly 模块。只有端到端收益稳定、输出一致、下载体积和内存合理，才值得切换。

The [Rust microbenchmark](../bench/results.md) measured a single scoring loop. Profile full jobs before adopting native or WebAssembly kernels. Check output parity, jobs per second, cancellation latency, cold start, peak memory and download size on the same inputs.

## 相关研究 / Related work

[UnPixel](https://github.com/oioio-space/unpixel) · [Unredacter](https://github.com/bishopfox/unredacter) · [Depix](https://github.com/spipm/Depixelization_poc) · [ONNX Runtime](https://github.com/microsoft/onnxruntime) · [Transformers.js](https://github.com/huggingface/transformers.js)

这些链接用于比较方法和评估工具。已随产品分发的依赖见 [第三方说明](../THIRD_PARTY.md)。

See [third-party notices](../THIRD_PARTY.md) for the components actually distributed with this project.
