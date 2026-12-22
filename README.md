<h1 align="center">Intelligence UI for Codex</h1>

<p align="center">在 Codex 对话里试算、比较和练习，把选好的结果合并成一条追问。</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.4.0/intelligence-ui-0.4.0.zip"><strong>下载 ZIP</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.4.0">v0.4.0 发布说明</a> · <a href="runtime/examples">示例</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cost-dark.png">
    <img src="docs/images/cost-light.png" alt="费用试算组件的本地预览 · 5 件 × 20 元，加 10 元运费，合计 110 元。选择已加入草稿。" width="540">
  </picture>
</p>
<p align="center"><em>费用试算组件的本地预览 · 5 件 × 20 元，加 10 元运费，合计 110 元。选择已加入草稿。</em></p>

## 安装 0.4.0

需要 **Node.js 18+** 和支持自定义命令的 **Codex 桌面端**。内联卡片需要客户端提供 Visualize。本版在 Windows 上测试。

1. [下载 intelligence-ui-0.4.0.zip](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.4.0/intelligence-ui-0.4.0.zip) 并解压。
2. 在同时包含 `desktop` 和 `runtime` 的目录打开终端，运行下面的安装命令。
3. 重新打开 Codex 桌面窗口，刷新命令菜单。

```powershell
node desktop/prompt.mjs install
```

## 在一个对话里试用

在空输入框中输入 `/iui`，**从菜单选中 `prompts:iui`**，再发送。客户端会补全命令。第一次使用时，请务必选择菜单项，仅发送普通文本可能无法加载。

| 菜单补全后发送的内容 | 当前对话中的效果 |
| --- | --- |
| `/prompts:iui` 或 `/prompts:iui on` | 开启并加载指南。再次执行仍为开启。 |
| `/prompts:iui status` | 只查询状态。 |
| `/prompts:iui off` | 停止生成新卡片。 |

开启后，试试下面的问题。

> 每件 20 元，数量可以选 1 到 10 件，加急运费可以选 10 或 20 元。让我调数量看总价，再把决定加入追问。

拖动滑块、勾选加急配送，观察图表和合计如何变化。点击 **加入指令** 后，选择会写入下方草稿。继续试选不会覆盖已加入的决定。点击 **更新此行** 或 **撤回** 可以单独修改一项。审核草稿后再点 **发送到当前对话**。如果客户端没有提供发送接口，可以复制草稿。

同一交互区域中的卡片共享一份草稿。修改草稿中的「【标题】」后，这一行会被视为手写内容。不同回答、窗口和项目之间不会合并选择。请勿填写密码或令牌。

## 还可以试什么

| 场景 | 仓库里的示例 |
| --- | --- |
| 看懂操作顺序 | [链表插入](runtime/examples/linked-list.json) · [网络关系](runtime/examples/network.json) |
| 比较和取舍 | [方案对比](runtime/examples/compare.json) · [费用试算](runtime/examples/cost.json) |
| 练习和自测 | [复习计划](runtime/examples/review.json) · [函数图像](runtime/examples/function.json) |

## 什么时候会加载

全局只安装桌面菜单入口与本地运行文件。新会话默认关闭，没有全局技能或后台服务。通过菜单发送开启命令后，模型根据问题选择合适的界面。简单问题仍可用文字回答。查询和关闭不会加载指南。

开关按会话 ID 保存，重开同一对话会保留状态。关闭不会清除历史消息。长对话压缩后如果缺少指南，再选一次菜单项即可。未出现菜单时，检查 `$CODEX_HOME/prompts/iui.md`，未设置 `CODEX_HOME` 时默认使用用户目录下的 `.codex`。

<details>
<summary><strong>从旧版升级、卸载与回退</strong></summary>

只有此前使用本项目专用插件源的用户，才需要在安装成功后执行以下两条命令，随后重新打开窗口。

```powershell
codex plugin remove intelligence-ui@atelier-intelligence-ui
codex plugin marketplace remove atelier-intelligence-ui
```

在 0.4.0 解压目录运行 `node desktop/prompt.mjs remove` 卸载。安装器会保留用户改过的文件和会话开关标记。若需要回到旧版，请先阅读[历史版本及回退说明](https://github.com/ConstantineXI-R/CodexIntelligenceUI/blob/1b5c981ad1d2ab11f225563aaaad673f57c096cd/README.md)。旧版会重新注册全局技能。

</details>

## 开发与验证

[组件说明](runtime/references/components.md) · [扩展与资料](runtime/references/extensions.md) · [生成器](runtime/scripts/build.mjs) · [验收记录](ACCEPTANCE.md)

在源码仓库运行 `node --test tests/*.test.mjs`。需要可解析的 Playwright 包和 Edge。宿主预览另需 Python 3.14，设置 `IUI_RENDER` 指向本机 Visualize 的 `scripts/render.py`，并将 `IUI_PREVIEW_DIR` 指向空的临时目录。缺少任一变量会跳过预览。截图使用本地预览环境，实际内联显示与发送能力取决于客户端。
