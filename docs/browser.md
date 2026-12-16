# 浏览器本地识别 / Browser-local recognition

MosaicReader 网页版在浏览器中分析图片、渲染候选字并重新打码比较。它支持自动估计参数，也提供字体、字号和网格的手动选择。实测显示它能处理部分 Windows 合成截图，但不同字体与渲染器的差距明显。下面保留成功、误字和拒识结果，方便判断适用范围。

The web app analyzes images and compares rendered candidates on the device. Automatic parameter estimation and manual controls are available. The measurements below describe a Windows-hosted browser test with public synthetic images. They do not establish accuracy on arbitrary screenshots or on other operating systems.

**v0.5.1** · [GDI、CSS 与 Canvas 实测 / Renderer results](gdi.md) · [v0.5.0 多语种结果 / Earlier results](multilingual.md) · [可选的本机模型 / Optional local model](local-model.md)

## 使用与本地部署 / Use and local hosting

从仓库根目录启动已有 Python 的静态服务器，再打开 localhost 地址：

From the repository root, serve the static files with an existing Python installation:

```sh
python -m http.server 8000 --bind 127.0.0.1 --directory docs
```

打开 [http://127.0.0.1:8000/](http://127.0.0.1:8000/)。无需识别服务器、API 密钥或模型下载。页面使用 JavaScript 模块、本地字体资源与词频资源，因此需要 HTTP 静态服务，直接双击 HTML 不属于测试过的部署方式。重新加载页面仍需要能够读取这些资源；当前没有离线安装或离线重新加载保证。

Open [http://127.0.0.1:8000/](http://127.0.0.1:8000/). A static HTTP server provides the page and assets. Recognition has no server endpoint. Direct file opening and a fully offline reload have not been verified.

- **自动模式**　在首页选择识别文字，再导入原尺寸图片。首次导入时默认自动搜索字体、字号和色块。只有简体中文内置样例会预选字体。
- **手动模式**　如果拒识或误字，框选文字区域，指定接近原图的字体、字号或网格，再重新识别。可选择浏览器能解析的 TTF、OTF、WOFF 或 WOFF2 文件。
- **核对修改**　点击结果字位定位图片区域，选择候选或手动改字，支持撤销和复制。匹配详情保留初始推测与像素误差。误差不能换算为正确率。
- **词频与词表**　简体中文默认按单字与相邻字频率辅助排序，可以关闭。若有其他经图像校验的读法，在逐行匹配详情里每行填一个词，按区分大小写的包含关系调整候选顺序。改动需要点击采纳。返回首页清空词表。

Automatic imports search the available fonts and permitted parameters. Manual controls and a local font file can reduce the search or match the original renderer more closely. Click a character to inspect alternatives, apply a correction, or undo it. Simplified Chinese frequency assistance affects ranking, while a separate context suggestion requires explicit application. Search ranges describe implemented controls, not measured accuracy guarantees.

### Windows GDI 截图 / Windows GDI screenshots

选好比例拉丁、俄语与乌克兰语或现代希腊语后，保留字体、字号、色块为「自动」即可。网页逐行比较浏览器和 Windows GDI 的绘制效果，后者需要设备上有对应的 Arial、Segoe UI 或 Calibri 常规字体。支持 18–24 px 字号和 3–5 px 方形均值色块。手动指定字体会缩小搜索范围，自选字体文件使用普通浏览器匹配。

「逐行匹配详情」里的 GDI 表示所用匹配方法。无法从这个标签判定截图来自哪款软件。两种读法有时会产生完全相同的色块。遇到接近的候选，展开详情，结合上下文核对后再决定是否替换。不要用两种渲染方式的误差数值直接比较可信度。

Choose proportional Latin, Russian/Ukrainian or Modern Greek, then leave font, size and block on Auto. Each line can match a browser or calibrated GDI rendering. The GDI path needs the corresponding regular Arial, Segoe UI or Calibri face on the device, 18–24 px type and 3–5 px square mean blocks. A manually selected font restricts the search. User-supplied fonts use the browser path.

The GDI label in **Line matching details** identifies the chosen method. It cannot identify the source application. Different readings can produce identical blocks. Review any alternatives in context. Errors from the two rendering methods use different scales.

The page loads [gdi.bin](assets/gdi.bin) alongside the other static assets and unpacks it locally on first use. Browsers without the necessary decompression API, or with missing or damaged calibration data, retain browser matching. [Rebuild and test the calibration](../tests/README.md#rebuild-the-optional-gdi-calibration).

| 识别文字 / Selected mode | 字号 / Size | 方格边长 / Block | 实际限制 / Limits |
|---|---:|---:|---|
| 简体、繁体、日语、韩语 / CJK | 15–26 px | 3–8 px | 中日韩与半角字符混排仅尝试 3–5 px。Mixed lines should start with a full-width glyph and include at least two. |
| 英文等宽 / Monospaced English | 18–24 px | 3–6 px | 6 px 网格要求字宽至少 12 px。The 6 px grid requires at least two blocks per character. |
| 比例拉丁、俄语与乌克兰语、现代希腊语 / Proportional Latin, Russian or Ukrainian, Modern Greek | 18–24 px | 3–5 px | 以单行、清晰、未经缩放的图为佳。Try a short, unscaled line with the matching font. |

除简体中文外，其他模式均为实验功能。只有部分字母、标点和混排组合受支持。新版本的测试与下文保留的简中历史数据分别统计。

Beyond Simplified Chinese all modes are experimental. The window language and recognition mode are independent. Open line matching details to compare close alternatives, prioritize existing candidates with a case-sensitive term list and apply a reading. Going back to the home page clears the term list.

鼠标操作时，普通区域显示像素箭头，按钮和链接显示像素手形。文本输入、对比滑杆、图片拖动和框选保留系统指针。触屏和强制颜色模式沿用浏览器默认样式。

With a fine pointer and hover support, the page uses a pixel arrow and a pointing hand. Text entry, the comparison slider, panning and cropping retain their system cursors. Touch-first devices and forced color mode keep browser defaults.

## 样例是否真的识别 / What the demo verifies

首页文字“马赛克真的能遮住文字吗”由浏览器用随页面加载的 Reader SC 字体、24px 字号绘制，再计算方形均值色块。点击试用后，应用将画布快照交给同一条识别流程，同时预选 Reader SC 字体，字号和网格仍自动搜索。结果不是把预存答案直接填入输出框。

The demo renders “马赛克真的能遮住文字吗” in the bundled Reader SC font at 24px and pixelates the canvas. Clicking it sends an image snapshot through recognition with Reader SC preselected. Size and grid remain automatic. The application does not copy the known demo string into the result field.

这提供了一个字体已知、生成与匹配环境相近的可重复样例。它不能代表未知截图的自动字体识别能力。测试还把生成的样例 PNG 作为普通图片重新导入，取消样例字体预选后也识别正确。

This is a controlled demonstration with a known font. A separate import of its exported PNG also succeeded without the demo font hint. Neither result predicts recovery of an unrelated redacted message.

其他七个模式各有一条样例，分别可试 3、4、5 px 色块。它们依赖本机字体，字体回退可能改变结果。测试机上 8 个模式共 24 次都返回了正确原文和色块大小。

Each of the seven other samples offers 3, 4 and 5 px blocks. The browser searches for a font, size and grid. All 24 combinations matched on the test PC. Fallback fonts on other systems may change the result.

## 隐私与离线证据 / Privacy and offline evidence

启动时页面从同一静态站点读取脚本、字体、词频等资源。图片使用浏览器本地文件读取与 Canvas 像素处理，本地字体也以字节传给当前页面的识别器。当前代码没有上传图片或字体的识别 API，也没有第三方统计脚本。localStorage 保存界面语言偏好，复制功能会写入系统剪贴板。

Startup downloads same-origin scripts, fonts, and vocabulary assets. Imported images and custom fonts are processed locally. The current implementation has no image-upload recognition API or third-party analytics script. Language preference is stored locally, and copying writes text to the system clipboard.

测试在页面和字体资源就绪后切断浏览器上下文网络，完成图片识别与交互，记录到零个新增 HTTP 请求。CSP 同时限制资源来源。这个证据覆盖测试过的当前版本和步骤，不等同于对任意修改后的部署作出隐私保证。

The automation disabled network access after initial loading and observed zero additional HTTP requests during the offline tests. The page also has a restrictive Content Security Policy. This evidence applies to the tested code and interactions.

当浏览器支持 Worker 与 OffscreenCanvas 时，字形计算在 Worker 中执行。缺少 OffscreenCanvas 时，页面使用分段执行的主线程路径。Firefox 与 WebKit 的样例测试均跑通，但没有在这些浏览器上重跑全部准确率集合。

Where Worker and OffscreenCanvas are available, matching runs in a worker. A yielding main-thread path handles browsers without OffscreenCanvas. The Firefox/WebKit checks below cover the demo rather than the complete corpus.

GitHub Pages 和普通静态部署没有模型入口。只有另行启动[本机服务](local-model.md)才会在符合条件的多候选行显示按钮。每次明确确认后，浏览器将预览中的候选文字交给启动器，后者只请求回环地址上的 Ollama。请自行核实下游服务的联网和日志设置。

The static site has no model endpoint. The [optional launcher](local-model.md) adds a per-request preview and explicit confirmation for eligible lines. The selected candidates reach the loopback Ollama service. Check its network and logging settings before use.

## v0.4 简体中文评测 / Simplified Chinese measurements

批量测试使用 [tests/browser.cjs](../tests/browser.cjs)，在 Windows 主机上的无头 Chromium 151 中导入公共合成图片。普通导入使用自动字体、自动字号、自动色块和默认开启的简体中文词频辅助。没有根据 manifest 指定正确字体或直接注入原文，也没有人工采纳上下文建议。

The runner imported each public fixture through the ordinary file input in headless Chromium on Windows. Font, size, and grid were automatic. Simplified Chinese frequency assistance was on. Manifest labels were used for scoring, not supplied to recognition.

| 输入组 / Input group | 整句正确 / Exact | 编辑数 / Characters | CER | 拒识 / Rejected | 导入到结果中位数 / Median |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pillow regression | 6/12 | 33/87 | 37.93% | 4 | 2101.5 ms |
| Windows TextRenderer regression | 11/12 | 8/87 | 9.20% | 1 | 1289.5 ms |
| Additional Windows sentences | 5/6 | 7/43 | 16.28% | 1 | 1165.0 ms |
| Bubble-background regression | 5/6 | 7/43 | 16.28% | 1 | 1115.0 ms |
| Negative fixtures | 4/4 empty outputs | 0/0 | n/a | 4 | 32.0 ms |
| Frozen challenge | 19/24 | 32/201 | 15.92% | 3 | 920.0 ms |

CER 与桌面评测采用相同编辑距离定义，包括被拒识正例的删除错误。负例包括随机色块、有损 JPEG、空白和纯色覆盖。四个例子全部拒识，不能证明一般的拒识能力。Pillow 组结果较差，体现生成端与浏览器字形渲染不一致时的局限。

CER uses the desktop scorer's edit-distance definition, including deletions for rejected positive images. The four negative cases produced empty outputs. Pillow recovery was substantially weaker, showing sensitivity to rasterizer differences.

这里的毫秒从 Playwright 开始设置文件输入计到页面出现结果或拒识提示，包括导入、解码、识别、页面更新及自动化等待开销，排除页面首次加载和字库资源准备。它不同于桌面的 Engine.Run 区间，不能直接用两组中位数推断浏览器与桌面算法的速度比。

Browser elapsed time starts before Playwright sets the file input and ends after the result/problem becomes readable. It includes image ingestion, decoding, recognition, UI updates, and automation waiting overhead. Initial page loading and asset preparation are excluded. Desktop Engine.Run timings use a different boundary.

### 挑战集按字体分组 / Challenge by font

每字体八句，来自 [冻结挑战集](../tests/challenge.md)。201 个字位包含否定词、虚构人名和罕见组合。

| Font | 浏览器整句 / Browser exact | 编辑数 / Characters | CER | 浏览器拒识 / Rejected | Browser median | Windows ZIP exact |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Microsoft YaHei | 8/8 | 0/66 | 0.00% | 0 | 874.5 ms | 8/8 |
| SimSun | 8/8 | 0/67 | 0.00% | 0 | 815.0 ms | 8/8 |
| SimHei | 3/8 | 32/68 | 47.06% | 3 | 1661.5 ms | 8/8 |
| Total | 19/24 | 32/201 | 15.92% | 3 | 920.0 ms | 24/24 |

Windows 桌面 ZIP 在同一组图上全对，浏览器对黑体的自动匹配仍有明显问题。因此不应把桌面的 24/24 用作网页版成绩。macOS、Linux 上的系统字体和浏览器渲染可能不同，本表尚未验证那些组合。

The packaged Windows desktop build recovered every challenge sentence. Browser SimHei matching remained weaker. These tables preserve separate product results, and they do not validate macOS/Linux font-rendering combinations.

### 可复现的实图案例 / Reproducible examples

以下编号对应 challenge.py 生成的 challenge0.png 至 challenge23.png，均无私人信息。文字以初始自动输出为准。

| Case | 原文 / Reference | 参数 / Parameters | 浏览器结果 / Browser result | 导入到结果 / Time |
| --- | --- | --- | --- | ---: |
| challenge5.png, success | 木匠正在修纸风筝 | Microsoft YaHei 21px, 7×7 | 木匠正在修纸风筝 | 852 ms |
| challenge19.png, wrong text | 周未然打算周末出门 | SimHei 19px, 6×6 | 芮未然打蓉吉末绂门 | 2433 ms |
| challenge16.png, rejected | 这张票不能再使用 | SimHei 16px, 3×3 | Empty, insufficiently close match | 1660 ms |

challenge19.png 的自动结果具有 5.60 的匹配误差，仍被接受，说明误差阈值也会放过错误字。challenge20.png 将“请勿删除最后一行”读成“溃埒删除最役一行”，误差为 4.33；这样的错误可能破坏否定含义，应该逐字核对。桌面 ZIP 对上述例子均读对。

The wrong-text examples show that an accepted low-dimensional pixel match can still be incorrect. In particular, misreading negation can change the meaning. The original image, initial output, and candidate list remain important evidence when reviewing a result.

### 浏览器兼容与操作检查 / Compatibility and interaction checks

v0.5 在 Chromium 151 上用 8 种模式各跑 3 档合成样例，24 次均读对。Firefox 151.0 和 Playwright WebKit 26.5 各验证 10 次，覆盖简中的 3 档和其余模式的 4 px 网格。三款引擎均在页面载入后断网。检查了像素指针的图形、点击位置和各区域的样式切换，触屏与强制颜色回退在 Chromium 模拟环境中验证。

In v0.5, Chromium passed 24 built-in examples, three block sizes for each of eight scripts. Firefox and WebKit each passed ten, including all three Simplified Chinese sizes and 4 px for the other modes. Recognition ran with the network disabled after startup. All three engines decoded the two cursor images and switched styles for different controls. Touch and forced colors were emulated in Chromium.

以下耗时保留自 v0.4。The timings below are from v0.4.

- Chromium 的自动化检查覆盖取消、重试、框选与还原、本机字体、改字与撤销、保留修改提示、语言切换、导入事件，以及 320–1440px 页面宽度。
- 复制使用模拟剪贴板接口验证。拖放和粘贴检查了页面事件，不等同于所有操作系统的原生交互。
- 本地上下文建议的显式应用、撤销及关闭词频辅助也有自动化检查。
- Firefox 151.0 的样例在 6、4、8px 网格全部正确，页面显示约 595、106、587ms。
- Playwright WebKit 26.5 的相同样例全部正确，页面显示约 1157、139、991ms，且该环境走无 OffscreenCanvas 路径。

The cross-browser numbers above are page-reported recognition intervals for the built-in demo. They differ from the Playwright import-to-result interval used in the corpus table. WebKit automation does not establish physical iPhone/iPad or Safari-on-macOS behavior.

## 复现评测 / Reproduce the measurements

先按 [桌面回归说明](../tests/README.md) 和 [挑战集说明](../tests/challenge.md) 生成公共图片及 manifests，再启动本地静态服务器。测试机需已有 Playwright、Chromium 和上述 Windows 字体。使用现有依赖时可以设置 NODE_PATH 指向该 node_modules。

Generate the public fixtures using the regression/challenge instructions, serve docs over localhost, and use an existing Playwright/Chromium environment.

```sh
# From the repository root, with the static server running in another shell.
node tests/browser.cjs http://127.0.0.1:8000/   /path/to/generated/hold.tsv   /path/to/generated/independent.tsv   /path/to/generated/extra.tsv   /path/to/generated/bubbles.tsv   /path/to/generated/negative.tsv   /path/to/challenge/challenge.tsv > /path/to/output/browser-results.tsv
```

未传 manifest 时，测试脚本检查首页样例和一部分操作。传入 manifest 时，脚本记录识别结果，不会因为某句识别错误就退出；要用 scorer 计算准确率。它仍会对页面异常、来源异常或离线阶段网络请求报错。

Without manifests, the runner checks the demo and selected interactions. With manifests, it records recognition output and enforces runtime/network checks. Recognition mistakes are scored separately.

在包含所有相对图片路径和 manifest 的输出目录中，使用相应 manifest 运行 scorer。历史对比允许错误时加 report-only，严格回归则去掉它。

```sh
python /path/to/repository/tests/score.py browser-results.tsv   hold.tsv independent.tsv extra.tsv bubbles.tsv negative.tsv challenge.tsv --report-only
```

脚本要求结果名与这些 manifest 完整对应。如果分别保存两个目录的 manifests，可以传绝对路径。结果只有一个数据集时只传该数据集 manifest。未通过样例和空输出都必须留在结果里，避免把拒识从 CER 分母中删掉。

## 公开实测图 / Published gallery

[逐张检查 24 张输入](https://shiaoming123.github.io/MosaicReader/#results)。[report.py](../tests/report.py) 把固定测试集的 PNG 和两个客户端的原始输出写入 [results.json](assets/results.json)。页面按 01–24 展示，文件按 0–23 编号。选择重试时只传原尺寸像素和自动设置，不传已知原文、样例编号、字体提示或存档输出。图表独立于识别模块。

The report is display-only. A replay uses the original PNG pixels with automatic settings. Neither the index nor the reference or archived text enters the matcher. Rebuild the gallery with the public manifests and recorded results.

```sh
python -B tests/report.py challenge.tsv windows-results.tsv browser-results.tsv docs/assets/results.json
```

[英文等宽测试](../tests/latin.cjs)独立调用匹配器。v0.5 的 14 个同一浏览器绘制的等宽英文与数字样例全部吻合，两个范围外输入没有给出结果。另有[比例字体测试](../tests/proportional.cjs)。这两组都绕过了文件导入和网格检测。

Run `node tests/latin.cjs` for the v0.5 monospaced check. Fourteen matched-renderer examples passed and two out-of-scope cases were rejected. This and `node tests/proportional.cjs` bypass image intake and grid detection. See the [PNG evaluations](multilingual.md) for full-path measurements.

## 当前边界 / Current limits

浏览器匹配依赖字体实际存在、Canvas 字形、原图尺寸、规则网格和足够保留的色块信息。放大截图、JPEG 压缩、模糊、变宽字体、混排、跨行裁切或纯色覆盖都可能导致拒识或误读。手动指定参数可以减少搜索，但不能补回已经消失的图像信息。多语言识别、未知字体与真实截图还需要更大的独立数据集。

Recovery depends on available fonts, Canvas rasterization, unscaled image geometry, regular blocks, and surviving information. Manual settings may improve calibration, but they cannot restore information removed by a solid mask. The current evidence supports experimentation and careful verification within the tested conditions.
