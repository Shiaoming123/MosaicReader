# 本机模型复核 / Optional local model review

[中文说明](#如何使用) · [English](#how-to-use-it) · [实测与限制 / Test results](multilingual.md)

GitHub Pages 和 Windows 预览包都能独立识别。只有从源码启动这个可选的 Python 服务，才会出现本机模型复核入口。它只对已有候选排序，不能补写没有匹配到的内容。

The website and Windows preview work independently. Only the optional Python launcher enables model review. It lets a local Ollama model suggest one of the readings that already fit the image.

## 如何使用

准备好 Python 3.10 或更高版本，以及**已经在本机运行的 Ollama 和已下载的本地模型**。在仓库根目录，把下列命令里的 `YOUR_LOCAL_MODEL` 替换为本机模型名。启动器只使用 Python 标准库，不安装软件、不下载模型，也不会启动 Ollama 或读取密钥。

```sh
python -B tools/local_model.py --model YOUR_LOCAL_MODEL --port 8765 --ollama-port 11434
```

1. 打开 `http://127.0.0.1:8765/`，照常导入图片。地址要与终端显示的一致。用 Ctrl+C 停止启动器。
2. 展开「逐行匹配详情」。只有尚未改动、同时存在多种合格读法的短句，才会显示「本机模型」按钮。只有一种读法时没有可选项。
3. 点击按钮，核对接收地址、模型和候选全文。每次都要主动点击「发送候选」。打开页面或仅预览不会发送。
4. 对照原图决定是否采纳。可以撤销。超时、格式异常或序号越界时保留原结果。取消会让网页停止等待，无法收回已经发出的内容。

**发送范围**为当前行的 2–6 条不同读法，每条 1–96 个 Unicode 码点，当前读法排在最前面。候选本身可能包含敏感文字。截图、字体、文件路径、词表与其他行均不会随请求发出。启动器不记录候选内容。

**先确认 Ollama 的配置。** 本机地址不能保证下游服务完全离线。只使用可信的本地服务和确实保存在本地的模型。按照 [Ollama 官方说明](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features)为 **Ollama 服务进程** 设置 `OLLAMA_NO_CLOUD=1`，重启 Ollama 后在日志里确认 `Ollama cloud disabled: true`。只在启动本工具的终端设置，无法改变已运行的服务。启动器不会修改本机配置或防火墙，也无法验证自定义模型别名背后的服务。要求严格离线时，还应在操作系统层阻止 Ollama 出站联网。

## How to use it

Use Python 3.10 or later, a running Ollama service and a model already installed locally. Run this command from the repository root with your local model name in place of `YOUR_LOCAL_MODEL`. The launcher uses the Python standard library. It does not start Ollama, download a model, install packages or read keys.

```sh
python -B tools/local_model.py --model YOUR_LOCAL_MODEL --port 8765 --ollama-port 11434
```

1. Open `http://127.0.0.1:8765/` and import an image. Use the exact IPv4 address printed by the launcher. Press Ctrl+C to stop it.
2. Open **Line matching details**. **Local model** appears only for short, unedited lines with multiple readings that passed the image check.
3. Inspect the model, destination and full list of choices. Select **Send choices** to confirm each request. Opening the page or the preview sends nothing.
4. Check the suggestion against the image before applying it. You can undo the change. Invalid replies and timeouts leave the reading intact. Closing a pending request stops the browser from waiting. It cannot recall text already sent.

Each request includes 2–6 unique readings of the selected line, with the current reading first. Each can contain 1–96 Unicode code points. The readings themselves may contain sensitive text. Screenshots, fonts, file paths, glossary entries and other lines stay out of the request. The launcher does not log the candidates.

**Check the downstream service first.** A loopback address alone cannot guarantee offline inference. Use a trusted local Ollama and a genuinely local model. Apply `OLLAMA_NO_CLOUD=1` to the **Ollama service process**, restart it and check its logs for `Ollama cloud disabled: true` as described in the [Ollama FAQ](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features). Setting the variable only in the launcher terminal cannot change an already running service. The launcher cannot verify custom aliases or modified servers. For strict isolation, block outbound access for Ollama at the operating system level. The launcher never changes system or firewall settings.

## 接口与验证 / Protocol and verification

启动器仅监听和访问 `127.0.0.1`，跳过环境代理，不跟随重定向。模型名不允许主机前缀、URL、cloud 或 remote 等标记。每次启动生成随机令牌，调用接口时检查 Host、Origin 和令牌。没有跨域许可，仅提供 `docs` 下的静态文件。服务请求限时 15 秒，浏览器限时 20 秒，双方限制消息大小。

The launcher binds and connects only to `127.0.0.1`. It bypasses proxy settings, follows no redirects and rejects model names with host prefixes, URLs or cloud/remote markers. Requests require a random per-launch token and exact Host and Origin headers. There is no CORS permission or directory listing. Static files are confined to `docs` with explicit MIME types for HTML, scripts, styles and WOFF2. The [Ollama chat API](https://docs.ollama.com/api/chat) receives a fixed instruction, the choices, a bounded index schema and `stream: false`. The service deadline is 15 seconds and the browser waits at most 20 seconds. Both directions have size limits.

以下测试使用合成候选和本机模拟服务，尚未验证真实模型的纠错率、性能或下游离线行为。The tests use a loopback stub. They do not measure real model accuracy, latency or downstream network behavior. The UI check uses the [browser test environment](../tests/README.md).

```sh
python -B tests/test_local_model.py
node tests/model-ui.cjs
```
