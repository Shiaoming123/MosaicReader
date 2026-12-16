# MosaicReader v0.5.1 · Windows GDI → Web

[在线试用 / Try the browser](https://shiaoming123.github.io/MosaicReader/) · [中文说明](../README.zh-CN.md) · [English](../README.md) · [复现步骤 / Reproduce](../tests/README.md) · [v0.5.0](multilingual.md)

**原来全部拒识的 36 张 GDI 图，现在网页版读对了 36 张。** 这组图参与过调试。第一批新留的 54 句，第一次测试读对 49 句。改进后固定代码，第二批独立的 54 句全部读对。三组结果分开列出，便于判断新版本在什么条件下有用。

**The browser now reads all 36 GDI images that v0.5.0 rejected.** Those images helped develop the feature. The first separate set produced 49 exact readings out of 54. After further work and a second code freeze, a new set produced 54 out of 54. The measurements below keep development runs separate from first attempts.

## 自己试一张 / Try an input

1. 保存[原始合成 PNG](assets/gdi-example.png)，保留 156 × 60 像素。打开网页版，选「拉丁字母 · 比例」，其他三项保留自动。
2. 导入图片，展开「逐行匹配详情」。在测试电脑上，结果是 `No, I'm fine.`，使用 Calibri 23 px、3 × 3 px 方格和 GDI 匹配。
3. 点击 `fine` 中的 `i`，可以单独检查这个字母。下面的界面截图仅供对照，识别要用上方的小图。

Save the [156 × 60 synthetic PNG](assets/gdi-example.png) at its original size. Choose **Latin · proportional** and keep font, size and block on **Auto**. In **Line matching details**, look for Calibri 23 px, GDI and 3 × 3 px. Click the `i` in `fine` to inspect one part of the joined pair. The screenshot below shows the interface after import.

![Automatic GDI reading of a Calibri line with the i selected](assets/gdi-reading.png)

## 两次独立测试 / Two first attempts

测试使用 Windows x64、Chromium 151.0.7922.34。每份清单含 54 句，俄语与乌克兰语、现代希腊语、比例拉丁字母各 18 句。每种模式下，三种字体和三种方格的每个组合各有两句。字号为 18–24 px，方格边长为 3、4 或 5 px。三种图片来源分别是 Windows TextRenderer 整行绘制、浏览器 CSS 排版截图、浏览器 Canvas 整行绘制，随后对方格做均值处理。

Each set contains 54 synthetic sentences. Every script has two examples for each combination of three fonts and three block sizes. We independently draw a full line with Windows TextRenderer, take a CSS screenshot at device scale 1 or draw the line on a separate Canvas. Each square is then filled with its mean intensity. The three sources repeat the same sentences and use each API's own origin. **A set of 54 stays a set of 54.**

网页只接收匿名 PNG 和用户选择的文字模式。字体、字号、网格、绘制方式全部自动。加载完页面后断网，使用文件选择控件导入。只统计首选，词表、模型、人工替换均未参与。一个标点、空格或重音有误即计为误读。拒识指界面未给出文字。字符错误率（CER）按编辑距离总和除以原文总字符数计算，拒识按整句缺失计算。

The [runner](../tests/multiscript.cjs) loads the page, disables network access and imports an anonymous PNG through the file input. Only the script is selected. The app gets no reference text, geometry, filename clue or renderer hint. The [scorer](../tests/score-scripts.py) compares the first reading without a glossary, a model or human edits. A wrong space, punctuation mark or accent counts as an error. Empty output counts as rejection. Character error rate (CER) divides total edit distance by the number of reference characters, counting each rejected line as entirely deleted.

### 第一批 / First set

[renderer.tsv](../tests/renderer.tsv) · 54 句 / sentences · 838 个字符 / characters

| 首次测试 / First run | 正确 / Exact | 误读 / Wrong | 拒识 / Rejected | CER | 中位 / Median |
|---|---:|---:|---:|---:|---:|
| GDI | 49 | 1 | 4 | 55/838 (6.56%) | 376.5 ms |
| CSS | 52 | 0 | 2 | 27/838 (3.22%) | 435.5 ms |
| Canvas | 52 | 0 | 2 | 27/838 (3.22%) | 390.5 ms |

GDI 首次把 `Mañana no puedo` 的第一个空格读成句点。拒识的是 `Це не моє місце`、`Não vi o João`、`No, I'm fine.` 和 `Güneş batıyor`。CSS 和 Canvas 都拒识了 `It's too late` 和 `Il tè è pronto`。这些失败帮助定位了粗方格、窄首字、字距与连写问题。修复后，三种来源回归均为 **54/54**。

The first GDI pass turned a space into a period in `Mañana no puedo` and rejected the four lines listed above. Both browser sources rejected the two narrow initials. After investigating these failures, we adjusted coarse-grid search, spacing, joined letters and narrow initials. **54/54 on each rerun is regression evidence.** The first-run figures describe the earlier prototype. Running the release code reproduces the later comparison.

### 第二批 / Follow-up set

[followup.tsv](../tests/followup.tsv) · 54 句 / sentences · 879 个字符 / characters

第二批清单由独立的测试智能体提前编排并校验字体覆盖，未用于定位第一批错误。识别代码、校准文件和测试脚本固定后才将清单放入项目并生成输入图片。表格每格依次为 **正确 / 误读 / 拒识**。

A separate test agent prepared the second manifest and checked glyph availability. The matcher, calibration and runner were frozen before importing that manifest into the project and rendering the inputs. Each cell gives **exact / wrong / rejected**.

| 识别模式 / Script | GDI | CSS | Canvas |
|---|---:|---:|---:|
| 俄语与乌克兰语 / Russian & Ukrainian | 18 / 0 / 0 | 18 / 0 / 0 | 17 / 1 / 0 |
| 现代希腊语 / Modern Greek | 18 / 0 / 0 | 18 / 0 / 0 | 17 / 0 / 1 |
| 比例拉丁字母 / Proportional Latin | 18 / 0 / 0 | 17 / 0 / 1 | 18 / 0 / 0 |
| **合计 / Total** | **54 / 0 / 0** | **53 / 0 / 1** | **52 / 1 / 1** |
| CER | 0/879 (0%) | 15/879 (1.71%) | 18/879 (2.05%) |
| 中位 / Median | 404 ms | 403.5 ms | 422.5 ms |
| P95 | 770 ms | 2,410 ms | 901 ms |
| 最慢 / Max | 1,278 ms | 3,362 ms | 1,760 ms |

54 张 GDI 输入均选择了 GDI 匹配，字体、字号、方格与生成参数一致。v0.5.0 在同一组 GDI 图上拒识 54 张。CSS 与 Canvas 的下列三个失败在两版中逐字相同。

All 54 GDI readings selected the calibrated path and matched the generating font, pixel size and block size. v0.5.0 rejected all 54 GDI images. Both versions gave identical first readings on each of the 54 CSS and 54 Canvas images, including these failures.

| 来源 / Source | 原文 / Reference | 结果 / Output | 字体 / Font | 方格 / Block |
|---|---|---|---|---:|
| CSS | The bus is late | 拒识 / Rejected | Calibri 22 px | 5 px |
| Canvas | Візьми парасольку | Візьми **н**арасольку | Segoe UI 19 px | 5 px |
| Canvas | Το μαγαζί έκλεισε | 拒识 / Rejected | Arial 20 px | 5 px |

## 速度与回归 / Timing and regressions

取 [layout.tsv](../tests/layout.tsv) 的 36 张原始 GDI 图，在同一台电脑上依次跑旧版、新版、新版、旧版。每轮使用新的浏览器环境，页面加载完毕后先导入一张空白图预热。计时从选择图片开始，到显示结果或拒识为止，含导入、网格检测、匹配、界面绘制和自动化开销。页面首次下载和字库加载不计入。

| 网页 / Web | 每轮正确 / Exact per run | 每轮拒识 / Rejected per run | 两轮中位 / Run medians | 合并中位 / Pooled median | P95 | 最慢 / Max |
|---|---:|---:|---:|---:|---:|---:|
| [v0.5.0](https://github.com/Shiaoming123/MosaicReader/tree/v0.5.0) | 0/36 | 36 | 1,976 / 1,976 ms | 1,976 ms | 2,942 ms | 3,426 ms |
| v0.5.1 | 36/36 | 0 | 319.5 / 346 ms | **327 ms** | 882 ms | 927 ms |

在这组图上，用户等待时间中位数缩短 **83.5%**。旧版最终全部拒识，新版全部读对。每版合并 72 次观测，P95 取升序第 69 个值。第二批 54 句的 P95 取升序第 52 个值。换用相同文字的 CSS 与 Canvas 回归图，新版分别读对 36/36 和 36/36，旧版分别为 36/36 和 35/36。

We ran the same 36 GDI images on one PC in the order v0.5.0, v0.5.1, v0.5.1, v0.5.0. Each run used a fresh browser context and one blank warm-up. Times include file input, decoding, grid detection, matching, display and automation overhead. They exclude page and font downloads. Median wait fell **83.5%** on this regression set. The old version finished with a rejection every time. The new version returned an exact reading every time. P95 uses the 69th of 72 timings per version and the 52nd of 54 on the follow-up. The CSS and Canvas versions of the same 36 lines scored 36/36 each, versus 36/36 and 35/36 in v0.5.0. [Repeat the comparison](../tests/README.md#compare-gdi-latency-with-v050).

## 仍需核对 / When to check a reading

同一个图块可能对应不同字母。下面这行法语来自 [alphabet.tsv](../tests/alphabet.tsv) 的开发样本 16。原文是 `Où est le café ?`，首选成了 `Oú est le café ?`。打开「逐行匹配详情」可以换回正确候选并撤销。这一项仍算误读。

The first estimate below has the wrong accent. The correct line appears in the alternatives. A near tie triggers a review prompt, and a manual correction can be undone. The displayed error describes the fit to observed blocks. It cannot tell you the probability that the sentence is right.

![A GDI example with an incorrect first estimate and the correct French accent available for review](assets/gdi-review.png)

- [连写与长句 / Calibri stress test](../tests/joins.tsv) — 30 条开发用例首次读对 28 条，修正窄首字后回归为 29 对、1 误、0 拒。`Don’t hit the button` 中的末尾 `n` 被读成 `rı`，正确整句在候选中。The initial pass read 28/30. On rerun, the only remaining mistake was the final `n` becoming two characters. The correct alternative does not count as a hit.
- [字母回归 / Alphabet regression](../tests/alphabet.tsv) — GDI 全部 48 句含开发样本，47 对、1 误、0 拒。另取其中 30 条测试样本，CSS 为 29 对、1 误，Canvas 为 30 对。The 48 GDI inputs include development examples. The 30 test lines scored 29 exact on CSS and 30 on Canvas. CSS changed `Já` to `Jà`.
- **颜色 / Contrast** — 复用原 36 句，前景与背景灰度为 0/255、230/28、76/245、95/226 时均逐句读对。Each of four grayscale variants passed 36/36 in Chromium. This repeats existing text and covers flat backgrounds only.
- **拒识 / Controls** — 36 张图改选错误文字模式，另 36 张用 Verdana、Times New Roman 或 Tahoma 绘制，均返回不确定。八种模式各测空白、实色遮挡、有损压缩和随机图，32 次均未输出文字。All 72 script/font controls and all 32 existing negative checks produced empty output. Other mismatched inputs can still give plausible mistakes.

## 同一张图换浏览器 / Browser differences

同一台 Windows 电脑，同一批 [36 张 GDI 回归图](../tests/layout.tsv)。Firefox 和 WebKit 都把 `Ich warte am See` 开头的大写 `I` 读成小写 `l`。Firefox 另拒识 `Потяг їде на південь`。

| Windows 浏览器引擎 / Engine | 正确 / Exact | 误读 / Wrong | 拒识 / Rejected |
|---|---:|---:|---:|
| Chromium 151.0.7922.34 | 36 | 0 | 0 |
| Firefox 151.0 | 34 | 1 | 1 |
| Playwright WebKit 26.5 | 35 | 1 | 0 |

Both other engines read the first `I` as `l`. Firefox also rejected one Ukrainian line. Chromium and Firefox ran offline after load. In Playwright WebKit we blocked subsequent HTTP requests because its offline switch prevented reading a local file. These are Windows engine checks. Safari, mobile devices, macOS and Linux were not evaluated here.

## 怎样匹配 / How matching works

浏览器先尝试本机网页绘制。没有得到吻合结果时，再检查 Windows 的整数字宽、字偶间距和连写。候选先比开头，再检查整行、局部色块和每个字符是否真的可见。同一张图里，不同行可以用不同的匹配方式。GDI 标记仅说明用哪种算法匹配，不能用来判断截图来自哪个应用。

The browser probes local Canvas and CSS rendering, then tries Windows advances, pair spacing and joined shapes when needed. It checks promising alignments against the full line and local windows. A cropped-away character cannot rely solely on the visible part of a joined pair. Different lines on one grid can use different methods. A GDI label identifies the matcher's choice.

[校准文件 / Calibration](assets/gdi.bin) · **142,205 bytes** · [生成和测试方法 / Build and test](../tests/README.md#rebuild-the-optional-gdi-calibration)

构建时测量 345 个单字符、它们的两两组合与 36 种 Calibri 连写。网页使用本机字体绘字，校准文件记录位置和墨量修正，不含字体文件、字形轮廓、位图或测试句子。网页启动时加载校准数据，需要时在本地解压。校准缺失、损坏、超时或浏览器无法解压时，仍可用普通浏览器匹配。公开网页不会上传截图，也不调用模型。

The build measures 345 individual characters, their ordered pairs and 36 Calibri clusters. The browser draws installed fonts and applies compact spacing and ink corrections. The calibration contains no font files, outlines, raster templates or test phrases. It loads with the page and decompresses locally on demand. A missing, corrupt or stalled calibration or an unavailable decompressor leaves the original browser matcher available. The public site reads images locally without a model.

**范围 / Scope.** 本次只更新网页版。GDI 适配限于三种比例文字模式、三种本机常规字体和方形均值打码。压缩、缩放、不同字体版本、粗体、复杂背景或其他 Windows 绘制方式都可能改变结果。请仅测试有权处理的图片。Windows 下载仍是 [v0.5.0](https://github.com/Shiaoming123/MosaicReader/releases/tag/v0.5.0)。

This web-only update covers the three proportional script modes on installed regular Arial, Segoe UI and Calibri. It needs unscaled square mean blocks of 3–5 px and type of 18–24 px. Other Windows drawing APIs, bold text, scaling, compression and textured backgrounds may behave differently. Use only images you are authorized to examine.

### 复现信息 / Reproducibility

Windows x64 build 22631 · Arial 7.01 · Segoe UI 5.65 · Calibri 6.26 · Chromium 151.0.7922.34 · Node 24.14.1 · Python 3.13.15. [Test commands](../tests/README.md) · [GDI source generator](../tests/WinSamples.cs) · [Calibration probe](../tools/GdiMetrics.cs) · [Calibration builder](../tools/build-gdi.cjs).

SHA-256，清单按 UTF-8 与 LF 换行计算。Text manifests use UTF-8 and LF line endings.

```text
3a153c0303dd2b9ef2d6b915da300725ee3cc04ec25b7abbbb3a9cbc94580fad  tests/renderer.tsv
86a77dcdba1a608e04df7775bb327cb98afd1cc76443cda55254f9fe17fdad8c  tests/followup.tsv
76217660ebbbfebcd1f038ad68bc71f84b0d64e389249904d5cbdc9d43ee5138  docs/assets/gdi.bin
```
