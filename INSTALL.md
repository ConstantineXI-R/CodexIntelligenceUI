# Intelligence UI 0.5.0 · Windows

[简体中文](#简体中文) · [English](#english)

## 简体中文

想先看看效果，直接用 Edge 打开解压后的 [Preview.html](releases/intelligence-ui-0.5.0-preview.html)。试试勾选两款机型，点「并排对比」和「设为首选」，再点「加入指令」。离线示例使用虚构数据，只能复制，关闭后不会保留试选。

### 安装或升级

1. 准备 Node.js 18 或更新版本。Codex 桌面端需要支持自定义命令和 Visualize。
2. 完整解压。双击 `Install.cmd`，无需管理员权限。也可在解压目录打开 PowerShell，运行下方两条命令。
3. 重新打开 Codex 窗口，在空输入框中输入 `/iui`，从菜单选中 `prompts:iui` 并发送。新会话默认关闭。要查看状态或关闭，在菜单补全后追加 `status` 或 `off` 并发送。

```powershell
node desktop/prompt.mjs install
node desktop/prompt.mjs verify
```

如果已有自定义的 `prompts/iui.md`，安装器会保留文件并停止。请先备份并检查冲突。安装位置由 `CODEX_HOME` 决定，未指定时使用用户目录中的 `.codex`。先前从专用插件源安装过 0.3.x 或更早版本的用户，还需按[旧版迁移说明](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.4.0)移除旧插件和专用源。

### 试用与回退

> 用虚构的五款手机示范预算筛选，按重量和电池容量画散点图。让我选两款，只看不同的参数，把首选和备选加入草稿。

点击表头切换排序。搜索框中按 ↓ 进入列表，↑ ↓ 移动，空格选择，Enter 展开详情，Esc 返回搜索。用「复制对比表」将当前可见的指标粘贴到电子表格。只有点击「发送到当前对话」才会请求发送可见草稿。缺少宿主接口时请手动复制。

- 从保留完整运行文件的 0.4.0 升级后，运行 `node desktop/prompt.mjs rollback` 可切回旧入口。
- 卸载当前 0.5.0 时运行 `node desktop/prompt.mjs remove`。手改文件和会话开关会保留。
- 操作后重新打开 Codex 窗口。在同一对话里关闭插件不会清除已有消息。

## English

Open [Preview.html](releases/intelligence-ui-0.5.0-preview.html) in Edge to try the fictional phone comparison offline. Select two rows, click **并排对比** (Compare), choose **设为首选** (Make first choice), then **加入指令** (Add to draft). The preview supports copying only and forgets your choices when closed.

### Install or upgrade

1. Use Node.js 18 or later and Codex desktop with custom prompts and Visualize.
2. Extract the entire archive. Double-click `Install.cmd` as a regular user or run both commands below in PowerShell from the extracted folder.
3. Reopen the Codex window. Type `/iui` in an empty composer, select `prompts:iui` from the menu and send. New conversations start with cards off. Append `status` or `off` after the menu completes the command to check or disable the current conversation.

```powershell
node desktop/prompt.mjs install
node desktop/prompt.mjs verify
```

The installer stops if it finds a customized `prompts/iui.md`. Back it up and check the conflict. It uses `CODEX_HOME`, defaulting to `.codex` under your user folder. If you used this project's old marketplace, follow the [migration notes](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.4.0) to remove that plugin and its marketplace.

### Try it and roll back

> Compare five fictional phones. Let me filter by budget, plot weight against battery capacity, choose two models and show only the differences. Add my first choice and backup to a draft.

Click a column heading to sort. Press ↓ in search to enter the list, ↑ or ↓ to move, Space to select, Enter for details and Esc to return to search. Use **复制对比表** (Copy comparison) to paste visible metrics into a spreadsheet. Only **发送到当前对话** (Send to this chat) requests a follow-up with the visible draft. Copy the text manually if the host has no send action.

- Run `node desktop/prompt.mjs rollback` to switch back after an upgrade if the full 0.4.0 runtime is still intact.
- Run `node desktop/prompt.mjs remove` to uninstall an active 0.5.0 installation. Edited files and saved chat switches remain.
- Reopen the Codex window after either action. Turning off a chat leaves earlier messages in its history.
