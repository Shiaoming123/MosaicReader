# 评测记录 / Evaluation

[v0.5 Windows 与网页多语种评测 / Multilingual evaluation](multilingual.md) · [Windows 脚本与空格用例 / Native script tests](../tests/NativeScripts.md)

本文记录 Windows 桌面引擎的历史基线、回归测试和事后新设计的挑战集。测试输出是受控合成图上的实测结果，字体来自测试机器。macOS、Linux 与浏览器使用各自的运行环境，这些 Windows 数字不能直接用于其他平台。

This page records Windows desktop recognition measurements. The project also includes macOS and Linux desktop ports. The Windows suites below have not established those ports' accuracy, latency, UI behavior, or feature parity. The [browser evaluation](browser.md) and [browser test runner](../tests/browser.cjs) describe the web path separately.

## 统计口径 / Measurement definitions

- 整句正确率要求输出与明文逐字一致。
- 字符错误率 CER 为全部字符编辑距离除以全部预期字符数。替换、插入、删除均计入，拒识的正例按空字符串计算删除数。
- 负例没有预期字符，单独统计误接受与拒识，不计算 CER。
- 耗时仅为 Engine.Run 的逐图时间，排除文件解码、程序启动、初始 Engine 构造、窗口操作和剪贴板操作。Run 内的参数搜索、字形生成、候选排序与解码会计入。
- 同一进程的模板缓存随输入顺序改变。下面是本机单轮描述性测量，没有反复随机化测试，不能作为一般速度保证或整个操作耗时。

CER includes rejected positive inputs in the denominator. Latency measures engine recognition only. The two packaged/development comparisons below are separate runs, so their timings should not be combined into one speedup estimate.

## 历史基线 / Historical baseline

最初的 12 条短句分别由 Pillow 和 Windows TextRenderer 生成，共 24 张图、174 个字位。它们使用单行、浅色纯背景和方形均值马赛克。生成端与识别端的字体和渲染器相近，会让评测更容易。历史报告如下，0.2 与 0.3 均不是本次最终 ZIP 的重跑。

| Input | Version | Exact / 12 | Rejected | Edits / 87 | Median Engine.Run |
| --- | --- | ---: | ---: | ---: | ---: |
| Pillow | 0.2 local precursor | 0 | 9 | 83 | <1 ms |
| Windows | 0.2 local precursor | 0 | 9 | 87 | <1 ms |
| Pillow | 0.3 historical run | 12 | 0 | 0 | 160 ms |
| Windows | 0.3 historical run | 11 | 0 | 2 | 824.5 ms |

0.2 会立即跳过大部分不支持的网格，所以低耗时不表示它完成了相同识别工作。测试组合覆盖 16、18、20、21、22、24px 字号与 4–8px 网格，并非这些参数的所有排列。原先名为 hold 的短句后来已经参与识别器调试，现应归为回归集。

对保存的 0.3 基线再次使用现有 scorer 计算，Windows 组仍为 2/87 编辑，即 CER 2.30%，该次 Engine.Run 中位数为 893.5ms。tests/README.md 的早期草稿曾误写为 3/87，现已更正。两处历史时间对应不同运行。

The earlier hold-labelled samples are now development regression fixtures. Their initial role does not make subsequent runs an independent held-out evaluation.

## v0.4 Windows ZIP 回归 / Packaged Windows regression

最终 Windows ZIP 解压后指定其中的 EXE 重跑全部 40 张图。36 个正例均精确匹配，四个负例均无文字输出。

| Group | Exact | Edits / characters | Rejected | Median Engine.Run |
| --- | ---: | ---: | ---: | ---: |
| Pillow | 12/12 | 0/87 | 0 | 164.0 ms |
| Windows TextRenderer | 12/12 | 0/87 | 0 | 1041.0 ms |
| Additional Windows sentences | 6/6 | 0/43 | 0 | 609.5 ms |
| Bubble backgrounds | 6/6 | 0/43 | 0 | 579.5 ms |
| Negative fixtures | 4/4 empty outputs | 0/0, CER unavailable | 4 | 0.0 ms |

负例包括固定随机色块、其 JPEG 压缩版本、空白图与纯色覆盖。四个例子全部拒识，仍不足以证明真实场景中的一般拒识能力。额外六句及气泡背景也被用于开发，属于回归测试。

开发阶段同样的 40 项断言也全部通过，当时五组中位数分别为 184、638、656、668、0ms。最终 ZIP 的 Windows TextRenderer 组更慢，不能声称所有场景都加速。识别结果和运行时间应分别判断。

The final packaged run passed all assertions. It does not establish JPEG recognition, unknown-font generalization, or a universal latency improvement. Full instructions and scope are in [the regression test guide](../tests/README.md).

## 事后新挑战 / Post-development challenge

引擎改动固定后另写 24 条新句，再运行两个版本，没有根据结果调整引擎。每字体八句，包含否定词、虚构人名和罕见组合。字号为 16、17、18、19、20、21、22、24px，网格为 3–8px，边界检查确认文字没有裁切。

| Font | 0.3 exact | 0.3 edits / characters | 0.3 rejected | v0.4 ZIP exact | v0.4 ZIP edits | v0.4 ZIP rejected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Microsoft YaHei | 8/8 | 0/66 | 0 | 8/8 | 0 | 0 |
| SimSun | 8/8 | 0/67 | 0 | 8/8 | 0 | 0 |
| SimHei | 5/8 | 20/68 | 1 | 8/8 | 0 | 0 |
| Total | 21/24 | 20/201, CER 9.95% | 1 | 24/24 | 0/201 | 0 |

开发对比版本也获得相同准确度。两个序列运行的整体计时分别如下，完整字体分组在 [challenge.md](../tests/challenge.md)。

| Comparison round | 0.3 median / total | v0.4 median / total |
| --- | ---: | ---: |
| Development comparison | 873.0 / 22287 ms | 604.5 / 15578 ms |
| Final ZIP comparison | 911.5 / 26068 ms | 594.0 / 16090 ms |

这个新集合使用已知的三种字体和相同 Windows 渲染流程，仍是小型受控测试。它没有覆盖未知字体、手写、多语混排或任意聊天截图。公开后应作为回归集保留；未来若用这些句子继续调参，就需要另建留出集合。

This frozen challenge provides additional evidence after the implementation was fixed. It is not an independently collected real-world dataset, and 24/24 here is not a general accuracy estimate.

## 失败例与候选 / Failure cases and candidates

0.3 的 Windows 21px SimHei、7×7 色块样例曾将“刚到办公室开会”读成“刚剖办公韭开会”，并误估为 22px。这里有两个替换错误。v0.4 将字号与实际字距分开计算，并补全积分图列，这个样例在回归中恢复正确。

挑战集的 0.3 失败也保留在报告中。一张拒识，两张错误文字，包括“周未然打算周末出门”和“雨声落在空的信封里”。v0.4 ZIP 在相同图上全部正确。已修复例子不能代表其他字号、字体或裁切条件必然正确。

挑战集全部 201 个字位分割正确。v0.4 的正确字符在像素前一名候选中出现 199 次，前三和前五名中出现 200 次，前十名中出现 201 次。开发版与最终 ZIP 的候选导出逐字节一致。当前词频解码已经使这 24 句全对，因此这些数字没有显示引入可选模型后的额外整句收益。

Candidate coverage is an oracle measure conditional on the selected geometry and candidate list. It is not a forecast of a local model's accuracy. If the correct glyph or character segmentation is missing, reranking alone may not recover it.

## 构建身份与复测 / Build identity and reproduction

测得的最终 Windows ZIP 内 EXE SHA256 为：

    baf6da85e6415811ed3011589d5c68a2558f1cff28f039d695a5a8c17de53e67

0.3 与开发对比构建的身份见 [challenge.md](../tests/challenge.md)。这些身份用于区分此次测量，不替代发布资产自己的校验清单。

在 Windows x64、Git Bash、已有 Python/Pillow、三种本机字体和 .NET Framework 编译器下，从仓库根目录运行：

    bash tests/run.sh /path/to/disposable-output

默认测试当前源码。要测试解压后的发布包，显式设置程序集路径：

    MOSAIC_READER_ASSEMBLY=/path/to/extracted/MosaicReader.exe bash tests/run.sh /path/to/zip-output

步骤、选择性套件、严格断言与历史版本 report-only 模式见 [tests/README.md](../tests/README.md)。挑战集另有生成、边界检查、两版评估和候选导出命令，见 [tests/challenge.md](../tests/challenge.md)。

[Separate Rust and C# microbenchmark](../bench/results.md) measures a numeric kernel only. Its timings do not describe desktop startup, font search, or complete recognition.
