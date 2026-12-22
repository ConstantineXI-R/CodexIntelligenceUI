# Intelligence UI 0.4.0

[105 项功能、17 个模块与 14 项验收](ACCEPTANCE.md) · [组件说明](runtime/references/components.md) · [资料与自由交互](runtime/references/extensions.md) · [按需加载包](releases/intelligence-ui-0.4.0.zip)

## 在当前对话开启

全局只保留桌面菜单入口。在空输入框中输入 `/iui`，选中 **prompts:iui** 后发送。选中后可以追加空格和参数，也可以把问题写在下一行。只输入普通文本 `/iui` 而没有选中菜单项时，新对话没有相应的命令说明，不能保证生效。

| 菜单补全后的消息 | 作用 |
|---|---|
| `/prompts:iui` 或 `/prompts:iui on` | 开启当前会话并加载指南，重复使用仍为开启 |
| `/prompts:iui status` | 只查询状态，不加载指南 |
| `/prompts:iui off` | 关闭当前会话，不加载指南 |

打开后，直接问「单链表插入时，两次赋值的顺序为什么重要」即可。只有交互有助于理解或决定时才会展示。简单问题保留文字。

[桌面命令](desktop/iui.md)安装到 `$CODEX_HOME/prompts/iui.md`。界面文件位于 `$CODEX_HOME/atelier-intelligence-ui/runtime-0.4.0/`，不注册插件源、技能、常驻服务或全局指令。桌面端仅在发送菜单项时展开命令，由模型按参数调用[入口](runtime/scripts/entry.mjs)。只在 on 成功时返回[界面指南](runtime/guide.md)。命令由模型执行，客户端的正常确认仍然有效。

未调用过的新对话不会由本工具注入任何规则。关闭不会擦除已有消息、工具结果或分支继承的历史，其他内置能力与记忆不受控制。没有后台自动恢复。如果长会话压缩后缺少指南，再选一次菜单项可重新加载。

[状态脚本](runtime/scripts/session.mjs)从宿主读取 CODEX_THREAD_ID。在 `$CODEX_HOME/atelier-intelligence-ui/threads/` 下只给已开启的会话保存一个内容为 on 的标记。未设置 CODEX_HOME 时使用用户目录下的 .codex。关闭会移除相应标记。重开同一对话会保留状态，新对话和使用独立会话 ID 的分支默认关闭。缺少有效 ID 时不会生成。此功能不记录消息正文，不安装全局钩子，不影响历史消息、内置 Visualize 和其他插件。

## 版本记录

0.4.0 改为桌面命令按需加载，移除全局技能和专用插件源，保留原会话开关与生成前检查。

0.3.1 补装桌面斜杠菜单项，并识别桌面端展开后另起一行的命令参数。回退到 [0.3.0 包](releases/intelligence-ui-0.3.0.zip)前先移除自定义命令。

0.3.0 新增按会话启用和生成前检查。需要恢复原有默认行为时可使用 [0.2.4 包](releases/intelligence-ui-0.2.4.zip)。

0.2.4 将所有下拉栏的箭头向内收至 16 CSS 像素。展开菜单与栏等宽，使用圆角、低对比度边框、中性高亮和右侧勾号。保留原生 select 的鼠标与键盘操作。已在本机 Edge 的宿主预览中验证，缺少 base-select 支持的旧内核沿用系统菜单。可用 [0.2.3 包](releases/intelligence-ui-0.2.3.zip) 回退。

0.2.3 使用随主题变化的中性色呈现按钮、滑块、单选框、复选框、进度和单序列柱形图。滑块与单行输入框共用高度和标题间距，选择按钮切换时保留原有宽度。预览测试覆盖 736 像素浅色、736 像素深色（125% 缩放）和 320 像素深色。可用 [0.2.2 包](releases/intelligence-ui-0.2.2.zip) 回退。

0.2.2 统一数字、日期、文本、多行草稿与下拉框的底色、边框、圆角和标题间距。鼠标点击后保持普通边框，Tab 导航保留中性焦点提示。上一版可用 [0.2.1 包](releases/intelligence-ui-0.2.1.zip) 回退。

0.2.1 调整了指令草稿的底色、细边框和圆角。标题与输入框之间保留 10 CSS 像素，输入框最小高度 70 CSS 像素，支持按内容增高。深浅主题、标题点击聚焦和多行编辑已在预览中验证。可用 [0.2.0 包](releases/intelligence-ui-0.2.0.zip) 回退到原样式。

## 交互方式

- 在回答内试选、翻页、调参数或筛选。单击「加入指令」把该卡的当前决定放进下方草稿。继续试选不会改动已加入的决定。
- 「更新此行」替换以该卡【标题】开头的整行。「撤回」移除该行。可以自由编辑草稿。删改【标题】后该行归为手写内容，插件无法继续定位它。其他行不受影响。
- 发送的内容就是可见草稿。只有点击「发送到当前对话」才请求宿主发送，确认与否由客户端处理。没有此接口时用「选中草稿以复制」。界面不修改底部原生输入框。
- 各卡要共享草稿，必须在同一回答的同一交互区域内生成。不会跨消息、跨项目或跨窗口收集决定。草稿和选项可能由宿主保存到该区域的私有状态，modelContent 为空。不要填写密码或令牌。

## 工作方式和边界

从「数量 5，单价 20，帮我看看数量和加急配送对总价的影响」开始，可以同时试用多种输入、实时计算和图表。也可以要求「让我选择复习时长，按勾选的任务计算剩余时间」体验跨卡状态。具体使用哪种呈现由当前模型和宿主决定。

1. 开启后模型按问题选择 steps、compare、form 三类模板，或把 ui 组件放进同一份 cards。需要特殊模拟时，使用宿主原有的隔离展示环境。
2. [校验器](runtime/scripts/schema.mjs) 限定字段、可用表达式与媒体格式，拒绝重复输入标识和未定义引用。编译时加入静态摘要，动态内容按文本创建。不会把传入资料作为脚本运行。
3. [控件与计算](runtime/assets/controls.js) 在片段内共享输入并刷新[图形](runtime/assets/figures.js)和[资料组件](runtime/assets/extras.js)。多张卡片只有一个可编辑指令区。无效输入阻止加入新决定，先前写入的草稿保留原样。
4. 模板只允许真实点击发起当前对话追问。宿主负责确认和权限。草稿超过快照限额时会提示。已生成的历史界面不会随升级自动改版。真实网络查询、外部业务和系统操作须由独立获授权的工具处理。

界面依赖当前桌面端的 Visualize 和 Node.js 18 以上版本。生成器独立核验当前会话开关。没有内联支持时退回文字。

[生成器](runtime/scripts/build.mjs) 校验 JSON，用[内联模板](runtime/assets/panel.html) 生成片段。控件和主题来自宿主，布局由插件组合。图片和来源由当前会话已有能力提供。内置模板不请求网络，不开后台服务，不修改客户端文件。交互区域与 Codex 应用本身仍有区别，显示和追问接口取决于客户端版本。

## 安装与移除

在解压后的目录执行 `node desktop/prompt.mjs install`。安装器只接管与 0.3.1 原版完全相同的旧命令，保留已编辑的文件。安装后重新打开桌面窗口，让客户端刷新菜单。

从旧版升级时，安装命令成功后，还需要注销旧插件与专用源。本机已完成。全新安装无需执行以下两条命令。

```powershell
codex plugin remove intelligence-ui@atelier-intelligence-ui
codex plugin marketplace remove atelier-intelligence-ui
```

移除 0.4.0 时，在同版目录执行 `node desktop/prompt.mjs remove`。仅移除内容相同的入口和运行文件，保留会话标记和经过编辑的文件。

## 验证

0.4.0 的 [3 项桌面命令测试](tests/desktop.test.mjs)覆盖按需读取、旧版迁移、安装与移除保护。测试记录见[验收记录](ACCEPTANCE.md)。

本机使用 Node.js、Playwright 和 Edge 运行 [3 项会话开关测试](tests/session.test.mjs)、[14 项交互测试](tests/panel.test.mjs)及 [1 项宿主预览测试](tests/preview.test.mjs)。测试使用隔离的模拟会话。预览测试调用本机的 Visualize 包装器，需要 Python 3.14。两项 IUI 环境变量未设置时会跳过预览测试。复现时按实际安装版本修正路径。

```powershell
$env:NODE_PATH = "$HOME\.cache\codex-runtimes\codex-primary-runtime\dependencies\node\node_modules"
$env:IUI_RENDER = "$HOME\.codex\plugins\cache\openai-curated-remote\visualize\1.1.1\skills\visualize\scripts\render.py"
$env:IUI_PREVIEW_DIR = Join-Path $env:TEMP "CodexIntelligenceUI\$([guid]::NewGuid())"
node --test tests/*.test.mjs
```

2026-12-22 在 Windows、Codex CLI 0.163.0、Visualize 1.1.1 上确认安装和技能发现，检查了浅色和深色预览。测试用模拟宿主核对发送内容、取消后重试和状态恢复。旧版已收到真实选题消息，新版尚未实际发送，自动选用率和不同客户端的像素一致性尚未验证。

## 回退

移除 0.4.0 后可将 [0.3.1 包](releases/intelligence-ui-0.3.1.zip) 解压到独立持久目录。回退会重新向模型提供全局技能。仅当确实希望恢复这种行为时，在旧版解压目录执行以下命令。

```powershell
codex plugin marketplace add .
codex plugin add intelligence-ui@atelier-intelligence-ui
node desktop/prompt.mjs install
```
