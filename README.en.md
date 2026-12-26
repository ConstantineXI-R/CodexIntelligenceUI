<h1 align="center">Intelligence UI for Codex</h1>

<p align="center">Filter options, compare trade-offs and try calculations in Codex desktop. Turn your choices into one editable follow-up.</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/intelligence-ui-0.5.0.zip"><strong>Download for Windows</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/Preview.html">Download offline demo</a> · <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.5.0">0.5.0 release notes</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/comparison-dark.png">
    <img src="docs/images/comparison-light.png" alt="Three fictional phones under ¥3,500. The draft contains the budget, a first choice and two alternatives." width="620">
  </picture>
</p>
<p align="center"><em>All three phones have the same storage. Turn on “Only differences” to see just price, weight and battery capacity.</em></p>

## Install or upgrade to 0.5.0

You need **Node.js 18+** and **Codex desktop** with custom prompt support. Inline cards require Visualize in the client. This version was tested on Windows.

1. [Download intelligence-ui-0.5.0.zip](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/intelligence-ui-0.5.0.zip) and extract the entire archive. To try it first, open `Preview.html` in Edge. The offline demo uses fictional data and lets you copy a draft without sending messages.
2. Double-click **Install.cmd** to install and verify the files. You can also run both commands below in the folder containing `desktop` and `runtime`.
3. Reopen the Codex desktop window to refresh the command menu.

```powershell
node desktop/prompt.mjs install
node desktop/prompt.mjs verify
```

Upgrading from 0.4.0 keeps your chat settings and previous runtime. See the [installation guide](INSTALL.md#english) for prompt conflicts and rollback. Check your download against [SHA256SUMS.txt](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.5.0/SHA256SUMS.txt).

## Try it in one conversation

Type `/iui` in an empty composer, **select `prompts:iui` from the menu**, then send. The client completes the command for you. Select the menu item on first use, as plain text alone may not load the tool.

| Send after selecting the menu item | Effect in this conversation |
| --- | --- |
| `/prompts:iui` or `/prompts:iui on` | Enable cards and load the guide. Repeating this leaves them enabled. |
| `/prompts:iui status` | Check the current state. |
| `/prompts:iui off` | Stop generating new cards. |

Once enabled, try this prompt.

> Compare five fictional phones. Let me adjust the budget and plot weight against battery capacity. Show only the differences between my picks, then let me add my first choice and backup to a draft.

| Desktop action | Result |
| --- | --- |
| Click a metric heading or use the sort menu | Sort by price, weight or another metric. Clicking the same heading cycles through ascending, descending and original order. |
| In search press ↓, then use ↑ ↓, Space and Enter | Move between rows, select an item and open details. Esc returns to search. Page Up and Page Down change pages. |
| Click a point in the plot | A wide window shows all metrics alongside the plot. The selected point stays put as you move toward the action button. |
| Pick two to four items and click **并排对比** (Compare) | Show differences, designate a first choice and copy visible metrics into Excel. Missing values remain visible as a dash. Each list can set its own selection limit. |

Search and view changes preserve your shortlist. If a lower budget excludes a pick, remove it or adjust the budget before adding the current selection to the draft.

Click **加入指令** (Add to draft) to save a choice. Further exploration leaves the saved line intact. Use **更新此行** (Update row) or **撤回** (Remove) to revise it. **撤销** (Undo) and **重做** (Redo) cover up to 12 card edits. Typing directly in the draft clears that history. Review the text before clicking **发送到当前对话** (Send to this chat). If the client lacks a send action, copy the draft.

Cards in one panel share a single draft. Editing a line's `【title】` prefix turns it into a manual entry. Choices stay within that panel and do not carry across replies, windows or projects. Keep passwords and tokens out of drafts.

## Desktop screenshots

These captures show the 0.5.0 components running locally with a simulated host and fictional data. The controls use Chinese labels. Sending a follow-up depends on the client.

<details>
<summary><strong>Filter by budget and sort by price</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/choices-dark.png">
    <img src="docs/images/choices-light.png" alt="Filter by budget and sort by price" width="680">
  </picture>
</p>

Four of the five phones fit the budget. Click the price heading to sort them. The three selected models stay visible above the list.

</details>

<details>
<summary><strong>Explore weight and battery capacity in a scatter plot</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/shortlist-dark.png">
    <img src="docs/images/shortlist-light.png" alt="Explore weight and battery capacity in a scatter plot" width="680">
  </picture>
</p>

Click a point to inspect its specs. The selected phone costs ¥2,999, weighs 185 g and has a 5,800 mAh battery and 256 GB of storage.

</details>

<details>
<summary><strong>Change the quantity and shipping fee</strong></summary>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cost-dark.png">
    <img src="docs/images/cost-light.png" alt="Change the quantity and shipping fee" width="680">
  </picture>
</p>

Five items at ¥20 cost ¥100 on the chart. Add ¥10 for express shipping and the draft shows a total of ¥110.

</details>

## More examples

| Goal | Sample definitions |
| --- | --- |
| Follow a sequence | [Linked list insertion](runtime/examples/linked-list.json) · [Network diagram](runtime/examples/network.json) |
| Compare options | [Comparison](runtime/examples/compare.json) · [Cost calculator](runtime/examples/cost.json) |
| Explore relationships | [Phone shortlist](runtime/examples/shortlist.json) · [Travel time and cost](runtime/examples/scatter.json) |
| Practice and review | [Study planner](runtime/examples/review.json) · [Function plot](runtime/examples/function.json) |

## When the guide loads

Installation adds a desktop menu entry and local runtime files. There is no global skill or background service. New chats start with cards off. After you send the activation command, the model chooses when a card helps. Simple questions may still get a text answer. Checking status or turning cards off leaves the guide unloaded.

The switch is stored per conversation ID. Reopening the same conversation keeps its state. Turning it off leaves earlier messages intact. If a long conversation loses the guide after compaction, select the menu entry again. If the menu is missing, check `$CODEX_HOME/prompts/iui.md`. The default Codex home is `.codex` in your user directory.

<details>
<summary><strong>Upgrade, uninstall and rollback</strong></summary>

Only users who installed an older version through this project's dedicated marketplace need to run these two commands after installation. Then reopen the window.

```powershell
codex plugin remove intelligence-ui@atelier-intelligence-ui
codex plugin marketplace remove atelier-intelligence-ui
```

Upgrading from 0.4.0 keeps conversation switches and the old runtime. The installer stops if it finds a customized `iui.md`. Run `node desktop/prompt.mjs rollback` from the 0.5.0 folder to switch back if the full 0.4.0 runtime is intact. Run `node desktop/prompt.mjs remove` to uninstall an active 0.5.0 installation. Edited files and chat switches remain. Reopen the window after either action. See the [installation guide](INSTALL.md#english).

</details>

## Development and verification

[Components](runtime/references/components.md) · [Extensions](runtime/references/extensions.md) · [Generator](runtime/scripts/build.mjs) · [Acceptance notes](ACCEPTANCE.md)

Run `node --test tests/*.test.mjs` from the source repository with Playwright available to Node and Edge installed. The host preview also needs Python 3.14. Set `IUI_RENDER` to the local Visualize `scripts/render.py` and `IUI_PREVIEW_DIR` to an empty temporary directory. The preview skips if either variable is missing. The screenshot is a local component preview. Inline rendering and sending depend on the client.

Use `py -3.14 tools/package.py <new-output-folder>` to rebuild the ZIP and offline demo. Set `IUI_PREVIEW_HTML` to the extracted `Preview.html` to run the [desktop test](tests/desktop-preview.test.mjs) against the packaged file.
