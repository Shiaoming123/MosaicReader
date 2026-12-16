# MosaicReader v0.5.0 · 多语种评测 / Multilingual evaluation

[English README](../README.md) · [中文使用说明](../README.zh-CN.md) · [Run the tests](../tests/README.md) · [Windows cases](../tests/NativeScripts.md)

> 本页保留 v0.5.0 的历史数据。原来网页全部拒识的 36 张 GDI 图，在 v0.5.1 回归时已全部读对。[查看新版本的两轮独立测试与误读](gdi.md)。
>
> These are historical v0.5.0 results. v0.5.1 read all 36 previously rejected GDI images on rerun. [See both rounds of independent evaluation and the errors](gdi.md).

**同一句话，绘制方式会改变结果。** 下面把三种来源分开统计。所有测试都在 Windows 上进行。网页使用 Chromium 151.0.7922.34，已选识别文字，字体、字号和网格均设为自动。计分采用第一次输出，未使用词表、模型或人工修改。

**Rendering changes the result.** These are original-size synthetic PNGs on Windows. The web tests use Chromium 151.0.7922.34, a selected script and automatic font, size and grid. Every score uses the initial output, including rejected lines. No glossary, model or manual edits contribute to it.

| 图片来源 / Source | How each image is made |
|---|---|
| Canvas | Draw a whole line on a separate browser canvas, then average each square. This most closely matches the solver. |
| CSS | Typeset a span, take an actual browser screenshot at device scale 1 and then apply the same block averaging. |
| GDI | Draw the line with Windows TextRenderer, checking the requested font and glyph coverage. Import that PNG into Chromium. |

三种来源保持句子、字体、字号、网格和偏移参数一致。各绘图接口对文字起点的定义不同。CSS 截图仍由同一款浏览器绘制。GDI 的结果也不能推及所有 Windows 应用。不同来源使用重复的文字，请不要把行数加起来当作独立样本量。

The APIs anchor text differently. The CSS screenshots share the browser engine. The GDI runs change the renderer but do not represent every Windows app. Do not add the repeated sentences across columns to get an independent sample count.

## 另留的 36 句 / Fresh layout test

The [layout manifest](../tests/layout.tsv) was frozen separately from development. It covers 12 phrases per alphabet, each with Arial, Segoe UI or Calibri, 18–24 px type and 3–5 px blocks. The test runner imports an anonymous `input.png`. It never passes the expected sentence, font or grid to the matcher. UTF-8 manifest SHA-256 with LF endings is `1d09774af0840c6e5ef81afe82d671c5e7f2dac8928a20e2d45a9a21eefc55ee`.

每格依次为整句正确、误读和拒识。Each cell lists exact, wrong and rejected sentences in that order.

| 模式 / Mode | Canvas | CSS | GDI → web |
|---|---:|---:|---:|
| 俄语与乌克兰语 / Russian & Ukrainian | 12 / 0 / 0 | 12 / 0 / 0 | 0 / 0 / 12 |
| 现代希腊语 / Modern Greek | 11 / 0 / 1 | 12 / 0 / 0 | 0 / 0 / 12 |
| 比例拉丁 / Proportional Latin | 12 / 0 / 0 | 12 / 0 / 0 | 0 / 0 / 12 |
| **合计 / Total** | **35 / 0 / 1** | **36 / 0 / 0** | **0 / 0 / 36** |
| 字符错误率 / CER | 16/583 (2.74%) | 0/583 (0.00%) | 583/583 (100.00%) |

三种模式都建议从原尺寸网页截图试起。Canvas 拒识的希腊语是 `Έχεις δύο λεπτά;`。GDI 绘制的同一批图全部被网页拒识。Windows 预览包不提供这三个模式，不能用它替代这项测试。

Start with original-size browser screenshots for these three modes. The rejected Canvas line was `Έχεις δύο λεπτά;`. Every GDI image in this set was rejected by the browser. The Windows preview does not include these three modes.

字符错误率 CER 用编辑距离总和除以原文总字数，包含空格与标点。拒识按整句缺失计入。错一个重音符号也算整句错误。

Character error rate (CER) is total edit distance divided by all reference characters, including punctuation and spaces. Rejections count as deletions of the entire line. A single wrong accent makes the sentence wrong.

## 48 句跨来源回归 / 48-sentence regression

The [primary set](../tests/multiscript.tsv) separates 32 development examples from 48 test sentences. The **first** frozen Canvas evaluation scored 45/48, with three rejections. The same inputs subsequently informed renderer checks. The table reports the final rerun. Treat it as regression evidence.

| 模式 / Mode | Canvas | CSS | GDI → web |
|---|---:|---:|---:|
| 繁体中文 / Traditional Chinese | 8 / 0 / 0 | 7 / 0 / 1 | 5 / 0 / 3 |
| 日语 / Japanese | 8 / 0 / 0 | 8 / 0 / 0 | 6 / 0 / 2 |
| 韩语 / Korean | 6 / 0 / 2 | 8 / 0 / 0 | 3 / 0 / 5 |
| 简体中文 / Simplified Chinese | 8 / 0 / 0 | 8 / 0 / 0 | 1 / 0 / 7 |
| 等宽英文 / Monospaced English | 8 / 0 / 0 | 8 / 0 / 0 | 3 / 1 / 4 |
| 比例拉丁 / Proportional Latin | 8 / 0 / 0 | 8 / 0 / 0 | 0 / 0 / 8 |
| **合计 / Total** | **46 / 0 / 2** | **47 / 0 / 1** | **18 / 1 / 29** |
| 字符错误率 / CER | 18/464 (3.88%) | 7/464 (1.51%) | 287/464 (61.85%) |

第一次封存时，48 张 Canvas 图读对 45 句。后续增加了对网页截图的核验，复测时原来被拒识的英文 `Close the window` 也通过了。两个韩语例子 `왼쪽으로 가세요` 和 `버스는 12번입니다` 仍被拒识。上表属于回归成绩。

### 速度 / Timing

| 版本 / Version | 每轮正确 / Exact per run | 第一轮 / Run 1 | 第二轮 / Run 2 | 中位 / Median | P95 | 最慢 / Max |
|---|---:|---:|---:|---:|---:|---:|
| v0.4 | 17/40 | 1824.5 ms | 1941 ms | 1867 ms | 3552 ms | 4650 ms |
| v0.5 | 38/40 | 995 ms | 1018.5 ms | 1007.5 ms | 3318 ms | 3691 ms |

We compared the browser at [6e0555a](https://github.com/Shiaoming123/MosaicReader/commit/6e0555a) with v0.5 using only the 40 Canvas images with modes common to both. We ran v0.4, v0.5, v0.5 and v0.4 consecutively, each with a new browser context, one blank warm-up and the same fixture order. Pooled medians use 80 timings per version. They include file intake, decoding, matching, display and automation overhead after loading the app. Timing stops on a result or rejection. This interval differs from desktop engine time.

新旧网页仅比较都有对应模式的 40 张 Canvas 图。每版两轮，计入拒识，排除首次加载页面与字库。对比的是这台机器上的实际等待时间。输入质量与硬件不同，耗时会变。

第一轮和第二轮两列均为该轮的中位耗时。P95 取每版 80 次耗时从短到长的第 76 个值。Run 1 and Run 2 are per-run medians. P95 uses the 76th observation in ascending order across both runs.

## 另外 30 句 / Alphabet regression

The [alphabet manifest](../tests/alphabet.tsv) has 18 development and 30 additional phrases. One of the 30 was seen during diagnostics. The CSS images were later used to investigate rendering differences. The initial CSS run matched 10/30. These 30 examples are now regression material.

| 模式 / Mode | Canvas | CSS | GDI → web |
|---|---:|---:|---:|
| 俄语与乌克兰语 / Russian & Ukrainian | 10 / 0 / 0 | 9 / 0 / 1 | 0 / 0 / 10 |
| 现代希腊语 / Modern Greek | 10 / 0 / 0 | 10 / 0 / 0 | 0 / 0 / 10 |
| 比例拉丁 / Proportional Latin | 10 / 0 / 0 | 9 / 1 / 0 | 0 / 0 / 10 |
| **合计 / Total** | **30 / 0 / 0** | **28 / 1 / 1** | **0 / 0 / 30** |
| 字符错误率 / CER | 0/484 (0.00%) | 14/484 (2.89%) | 484/484 (100.00%) |

这 30 句中，浏览器能读出全部 Canvas 图，但改由 Windows TextRenderer 绘制后，没有一张达到网页的接受标准。即使字体同名，系统对字距、笔画边缘与透明背景的处理也会影响结果。不要用浏览器内置样例推断陌生软件截图的可读性。

The browser rejected every GDI image in this group. Font names alone do not determine glyph spacing, antialiasing or how text blends into the background. A low matching error measures a fit to the blocks, not the probability of a correct sentence.

### 能否自己核对 / Review a mistake

- CSS · `Já mám dvě kočky` → `Jà mám dvě kočky`. The correct accent survives among the close readings. The initial output still counts as wrong.
- GDI · `Room 831 is ready` → `Rcom 831 is ready`. Open line matching details and enter `Room` in the glossary. The existing alternative moves up. Applying it is a separate, undoable action.

![Glossary example with an unchanged initial estimate and two alternatives](assets/terms-en.png)

在逐行匹配详情里输入 `Room`，可以看到已有候选命中。输入词表不会改原文。[查看中文核对界面](assets/terms.png)。只有手动采纳后才会替换，支持撤销。可选的[本机模型](local-model.md)也只能对候选进行选择。我们使用回环模拟服务验证了发送与取消，没有测量真实模型的纠错率。

The optional [local model](local-model.md) can only choose an existing reading. A loopback stub tested the protocol, cancellation, invalid responses and undo. No model accuracy result is claimed.

## Windows 预览包 / Windows x64 preview

The extracted Windows executable read the PNGs directly. All figures below use installed Windows fonts and the [native runner](../tests/NativeScripts.md) or the [original challenge](../tests/challenge.md).

| Group | Exact / wrong / rejected | CER |
|---|---:|---:|
| Traditional Chinese, Japanese, Korean without spaces and monospaced English, 8 each | 32 / 0 / 0 | 0 / 346 |
| Spaced Korean, original regression | 8 / 0 / 0 | 0 / 90 |
| Spaced Korean, additional sentences | 5 / 0 / 3 | 30 / 79 |
| Original Simplified Chinese challenge | 24 / 0 / 0 | 0 / 201 |

These 32 TextRenderer images use Microsoft JhengHei, MS Gothic, Malgun Gothic and Consolas, at 18/20/22/24 px with 3/4/5/6 px mean blocks. They use different phrases and font combinations from the 48-sentence table. On those same 32 images the v0.4 browser matched 27 and v0.5 matched 31. The last rejection was `Hello world 123`. The 32 were inspected during development. They do not measure how well arbitrary cropped messages can be read.

上述 32 张图与前面的 48 句使用不同文字和字体组合。浏览器在这 32 张上从 27 句提高到 31 句，Windows 预览包读对 32 句。带空格韩语另测，特别短的词仍可能漏掉。Windows 还通过了原有 36 张简体中文文字图和 4 张干扰图的回归检查。

The browser retained 19/24 on the [Simplified Chinese gallery](browser.md), including two incorrect outputs and three rejections. Each of the eight modes rejected a blank, a solid mask, a noisy grid and the lossy JPEG fixture. Four negative images do not establish a general false-positive rate. Only inspect images you are authorized to view.
