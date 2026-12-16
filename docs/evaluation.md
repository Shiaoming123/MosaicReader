# 评测记录 / Evaluation

12 条未参与调参的中文短句，每条分别用 Pillow 和 Windows TextRenderer 生成。24 张图共 174 个字位。单行、纯色背景、均值马赛克，字体来自本机。使用与生成端相近的渲染器会让测试更容易。这里没有 JPEG、缩放图或未知字体的泛化数据。

Twelve held-out sentences rendered twice each. These synthetic PNGs have flat backgrounds, single lines, known system fonts and square mean blocks. The engine can use the same font families and related rasterizers. This is a controlled test, not a field accuracy estimate.

| Input | Version | Exact / 12 | Rejected | Edits / 87 | Median ms |
|---|---|---:|---:|---:|---:|
| Pillow | 0.2 | 0 | 9 | 83 | <1 |
| Windows | 0.2 | 0 | 9 | 87 | <1 |
| Pillow | 0.3 | 12 | 0 | 0 | 160 |
| Windows | 0.3 | 11 | 0 | 2 | 824.5 |

拒识按空字符串计算编辑距离。旧版会立即跳过不支持的网格。耗时是一次本机运行的逐图中位数，排除启动、初始字库生成与文件解码。0.2 为本地前身程序，仓库提供 0.3 的复测工具。测试实际覆盖 16、18、20、21、22、24 像素和 4–8 像素色块，并非所有排列。

Rejected images count as empty predictions. Latency excludes startup, initial glyph generation and file decoding. The legacy local build immediately skipped most unsupported inputs. The scripts reproduce the current release only. Results can vary with system fonts and rasterizers.

### 失败样例 / Failure case

Windows TextRenderer • SimHei 21 px • 7 × 7

- Reference  刚到办公室开会
- Output  刚剖办公韭开会
- Estimated size 22 px

### 复测 / Reproduction

Windows x64, Git Bash, Python 3.13, Pillow 13, Microsoft YaHei, SimSun, SimHei. Build the desktop executable first. Use a dedicated disposable output directory.

    bash tests/run.sh /d/CodexTemp/MosaicReader/evaluation

Columns printed per renderer are group name, exact matches, sample count, rejections, edit distance, reference length, character error rate (%) and median milliseconds. Generated images, labels and results.tsv stay in the specified directory.

[Separate Rust and C# microbenchmark](../bench/results.md)
