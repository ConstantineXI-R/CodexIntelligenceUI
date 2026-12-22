<h1 align="center">Intelligence UI for Codex</h1>

<p align="center">Explore a calculation, compare options or practice a concept in Codex, then turn your choices into one editable follow-up.</p>

<p align="center">
  <a href="README.md">简体中文</a> · <strong>English</strong>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.4.0/intelligence-ui-0.4.0.zip"><strong>Download ZIP</strong></a>
  &nbsp;·&nbsp; <a href="https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/tag/v0.4.0">v0.4.0 release</a> · <a href="runtime/examples">Examples</a>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/cost-dark.png">
    <img src="docs/images/cost-light.png" alt="Local preview of the cost calculator · Five items at ¥20 plus ¥10 shipping. The ¥110 total is in the draft." width="540">
  </picture>
</p>
<p align="center"><em>Local preview of the cost calculator · Five items at ¥20 plus ¥10 shipping. The ¥110 total is in the draft.</em></p>

## Install 0.4.0

You need **Node.js 18+** and **Codex desktop** with custom prompt support. Inline cards require Visualize in the client. This version was tested on Windows.

1. [Download intelligence-ui-0.4.0.zip](https://github.com/ConstantineXI-R/CodexIntelligenceUI/releases/download/v0.4.0/intelligence-ui-0.4.0.zip) and extract it.
2. Open a terminal in the folder containing both `desktop` and `runtime`. Run the command below.
3. Reopen the Codex desktop window to refresh the command menu.

```powershell
node desktop/prompt.mjs install
```

## Try it in one conversation

Type `/iui` in an empty composer, **select `prompts:iui` from the menu**, then send. The client completes the command for you. Select the menu item on first use, as plain text alone may not load the tool.

| Send after selecting the menu item | Effect in this conversation |
| --- | --- |
| `/prompts:iui` or `/prompts:iui on` | Enable cards and load the guide. Repeating this leaves them enabled. |
| `/prompts:iui status` | Check the current state. |
| `/prompts:iui off` | Stop generating new cards. |

Once enabled, try this prompt.

> Each item costs ¥20. Let me pick 1 to 10 items and choose ¥10 or ¥20 for express shipping. Show how the total changes and let me add my choice to a follow-up.

Move the slider and select express shipping to see the chart and total change. Click **加入指令** (Add to draft) to save your choice. Trying another value leaves that choice intact. Use **更新此行** (Update row) or **撤回** (Remove) to revise it. Review the draft, then click **发送到当前对话** (Send to this chat). If the client lacks a send action, copy the draft instead.

Cards in one panel share a single draft. Editing a line's `【title】` prefix turns it into a manual entry. Choices stay within that panel and do not carry across replies, windows or projects. Keep passwords and tokens out of drafts.

## More examples

| Goal | Sample definitions |
| --- | --- |
| Follow a sequence | [Linked list insertion](runtime/examples/linked-list.json) · [Network diagram](runtime/examples/network.json) |
| Compare options | [Comparison](runtime/examples/compare.json) · [Cost calculator](runtime/examples/cost.json) |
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

To uninstall, run `node desktop/prompt.mjs remove` from the extracted 0.4.0 folder. The installer preserves edited files and conversation markers. For a rollback, see the [previous installation notes](https://github.com/ConstantineXI-R/CodexIntelligenceUI/blob/1b5c981ad1d2ab11f225563aaaad673f57c096cd/README.md) (Chinese). Earlier versions restore global skill registration.

</details>

## Development and verification

[Components](runtime/references/components.md) · [Extensions](runtime/references/extensions.md) · [Generator](runtime/scripts/build.mjs) · [Acceptance notes](ACCEPTANCE.md)

Run `node --test tests/*.test.mjs` from the source repository with Playwright available to Node and Edge installed. The host preview also needs Python 3.14. Set `IUI_RENDER` to the local Visualize `scripts/render.py` and `IUI_PREVIEW_DIR` to an empty temporary directory. The preview skips if either variable is missing. The screenshot is a local component preview. Inline rendering and sending depend on the client.
