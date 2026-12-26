<h1 align="center">Intelligence UI for Codex</h1>

<p align="center">在 Codex 对话里筛选方案、比较差异、试算成本，再把决定合并成一条可编辑的追问。</p>

<p align="center">
  <strong>简体中文</strong> · <a href="README.en.md">English</a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/intelligence-ui-0.5.0.zip"><strong>下载 Windows 安装包</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/Preview.html">下载离线示例</a> · <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.5.0">0.5.0 更新说明</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/comparison-dark.png">
    <img src="docs/images/comparison-light.png" alt="在 3,500 元预算下并排比较三款虚构手机。均衡 Plus 已设为首选，两款备选和预算一起进入指令草稿。" width="620">
  </picture>
</p>
<p align="center"><em>三款机型的存储容量相同。勾选「只看差异」，表格就只显示价格、重量和电池容量。</em></p>

## 安装或升级到 0.5.0

需要 **Node.js 18+** 和支持自定义命令的 **Codex 桌面端**。内联卡片需要客户端提供 Visualize。本版在 Windows 上测试。

1. [下载 intelligence-ui-0.5.0.zip](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/intelligence-ui-0.5.0.zip) 并完整解压。想先试用，可以直接用 Edge 打开包内的 `Preview.html`。离线示例使用虚构数据，支持复制草稿，不会发送消息。
2. 双击 **Install.cmd** 完成安装和校验，或在包含 `desktop` 和 `runtime` 的目录打开终端，运行下面两条命令。
3. 重新打开 Codex 桌面窗口，刷新命令菜单。

```powershell
node desktop/prompt.mjs install
node desktop/prompt.mjs verify
```

从 0.4.0 升级会保留会话开关和原版运行文件。遇到自定义命令冲突或需要回退时，参阅[安装说明](INSTALL.md)。可用 [SHA256SUMS.txt](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/SHA256SUMS.txt) 核对下载文件。

## 在一个对话里试用

在空输入框中输入 `/iui`，**从菜单选中 `prompts:iui`**，再发送。客户端会补全命令。第一次使用时，请务必选择菜单项，仅发送普通文本可能无法加载。

| 菜单补全后发送的内容 | 当前对话中的效果 |
| --- | --- |
| `/prompts:iui` 或 `/prompts:iui on` | 开启并加载指南。再次执行仍为开启。 |
| `/prompts:iui status` | 只查询状态。 |
| `/prompts:iui off` | 停止生成新卡片。 |

开启后，试试下面的问题。

> 用五款虚构手机做一次选购练习。预算上限可以调，按重量和电池容量画散点图。让我挑几款只看不同的参数，最后把首选和备选加入草稿。

| 桌面操作 | 效果 |
| --- | --- |
| 点列表表头或使用排序菜单 | 按价格、重量等指标升序或降序排列。再点一次降序表头恢复原始顺序。 |
| 从搜索框按 ↓，然后用 ↑ ↓、空格和 Enter | 在列表移动、勾选和展开详情。Esc 返回搜索，Page Up / Page Down 翻页。 |
| 在散点图点选机型 | 宽度足够时右侧显示完整参数。移动到操作按钮时仍会保留点选的机型。 |
| 选两到四项，再点「并排对比」 | 可只看差异、指定首选、复制当前表格到 Excel。未知值保留为「—」。每份清单的上限可单独设置。 |

搜索和切换视图保留选择。调低预算后，超出条件的已选项会收到提示。移除该项或调整预算后，才可以把当前选择加入草稿。

点击 **加入指令** 后，选择会写入下方草稿。继续试选不会覆盖已加入的决定。用 **更新此行** 或 **撤回** 单独修改一项，最近 12 次卡片操作支持 **撤销** 和 **重做**。直接编辑草稿会清空这段操作历史。审核后再点 **发送到当前对话**。如果客户端没有提供发送接口，可以复制草稿。

同一交互区域中的卡片共享一份草稿。修改草稿中的「【标题】」后，这一行会被视为手写内容。不同回答、窗口和项目之间不会合并选择。请勿填写密码或令牌。

## 桌面截图

以下截图来自本地运行的 0.5.0 组件，使用模拟宿主和虚构数据。真实对话中的发送按钮取决于客户端支持。

<details>
<summary><strong>用预算缩小范围，再按价格排序</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/choices-dark.png">
    <img src="docs/images/choices-light.png" alt="用预算缩小范围，再按价格排序" width="680">
  </picture>
</p>

五款手机中有四款在预算内。点击「价格」按升序排列，勾选的三款会保留在列表上方。

</details>

<details>
<summary><strong>在散点图里查看重量与电池容量</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/shortlist-dark.png">
    <img src="docs/images/shortlist-light.png" alt="在散点图里查看重量与电池容量" width="680">
  </picture>
</p>

选中均衡 Plus，右侧显示 2,999 元、185 g、5,800 mAh 和 256 GB。点击其他点可切换机型。

</details>

<details>
<summary><strong>调整数量和运费，观察合计变化</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cost-dark.png">
    <img src="docs/images/cost-light.png" alt="调整数量和运费，观察合计变化" width="680">
  </picture>
</p>

5 件商品，每件 20 元，加急配送 10 元。图中商品小计为 100 元，草稿里的含运费合计为 110 元。

</details>

## 还可以试什么

| 场景 | 仓库里的示例 |
| --- | --- |
| 看懂操作顺序 | [链表插入](runtime/examples/linked-list.json) · [网络关系](runtime/examples/network.json) |
| 比较和取舍 | [方案对比](runtime/examples/compare.json) · [费用试算](runtime/examples/cost.json) |
| 看指标之间的关系 | [候选清单](runtime/examples/shortlist.json) · [通勤时间与费用](runtime/examples/scatter.json) |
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

从 0.4.0 升级可直接运行安装程序，已有会话开关和旧版运行文件会保留。自定义过的 `iui.md` 会触发冲突保护。原来的 0.4.0 文件完整时，可在 0.5.0 目录运行 `node desktop/prompt.mjs rollback` 切回旧入口。运行 `node desktop/prompt.mjs remove` 可卸载当前 0.5.0，用户修改的文件和会话标记会保留。操作后重新打开窗口。详见[安装说明](INSTALL.md)。

</details>

## 开发与验证

[组件说明](runtime/references/components.md) · [扩展与资料](runtime/references/extensions.md) · [生成器](runtime/scripts/build.mjs) · [验收记录](ACCEPTANCE.md)

在源码仓库运行 `node --test tests/*.test.mjs`。需要可解析的 Playwright 包和 Edge。宿主预览另需 Python 3.14，设置 `IUI_RENDER` 指向本机 Visualize 的 `scripts/render.py`，并将 `IUI_PREVIEW_DIR` 指向空的临时目录。缺少任一变量会跳过预览。截图使用本地预览环境，实际内联显示与发送能力取决于客户端。

运行 `py -3.14 tools/package.py <新输出目录>` 可重建安装包和离线示例。用 `IUI_PREVIEW_HTML` 指定解压后的 `Preview.html`，可以直接对包内页面运行[桌面测试](tests/desktop-preview.test.mjs)。
