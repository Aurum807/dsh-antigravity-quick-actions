# dsh-antigravity-quick-actions

Slash-menu quick actions for DeepSeek Harness: pick a recipe from the `/` menu
and a ready-made prompt lands in the composer.

## What it does

- Adds its own group to the `/` menu, ahead of built-in commands and skills.
- 21 built-in recipes across Writing / Coding / Research / Session / Documents,
  each with an English key and a description that follows the UI language.
- Selecting one inserts the whole prompt into the composer; you append your
  content and send.
- Purely client-side: no extra model request, no extra RPC.

## Install

Via the DSH plugin manager (Settings → Plugins → Add plugin), pointing at this
repository or at the published npm package `dsh-antigravity-quick-actions`.

Requires the DSH desktop/web app. The plugin injects
`@deepseek-ai/dsh-client-ui-conversation` and registers an input-trigger source.

Use **1.0.1 or later**: 1.0.0 registers its browser bundle under the wrong
module id and makes the DSH web boot fail (see Troubleshooting).

## Troubleshooting

### The app fails to start after installing this plugin

`1.0.0` registers its browser factory under `dsh-quick-actions` while the
package is named `dsh-antigravity-quick-actions`. The client module loader keys
every package's entry by its package name, so the package's boot row never
satisfies; the loader re-executes the bundle from the row's fallback URL, the
second execution trips the duplicate-factory guard, and the page boot dies:

```
client-modules: duplicate factory registration for "dsh-quick-actions" (bundle executed twice without invalidate?)
client-modules: dsh-antigravity-quick-actions import failed
```

DSH then reports the failure and can fall back to safe mode. Disable or remove
the plugin to boot normally, then install `1.0.1` or later, which registers
`id: 'dsh-antigravity-quick-actions'`.

The rule for anyone editing `client.js`: the argument to
`__ModuleLoader__.load({ id })` must equal `package.json`'s `name`, and the
bundle must register exactly once. `npm test` enforces both.

## Use

Type `/` in the composer. The first group is the quick actions. Type Chinese or
English to filter: `/总结`, `/代码`, `/ppt`, `/debug` all match.

## Customise

Create `.dsh/quick-actions.json` in the session workspace (see
[`examples/quick-actions.json`](examples/quick-actions.json) for a starter file):

```json
{
  "actions": [
    {
      "id": "weekly-report",
      "name": "Weekly report",
      "section": "Writing",
      "description": "把本周的零散记录整理成周报",
      "keywords": ["weekly", "周报"],
      "text": "请把下面的素材整理成一份周报：\n\n"
    }
  ]
}
```

`name` and `text` are required. A matching `id` overrides a built-in entry.
Changes appear within about 8 seconds (the file is cached briefly).

If the file cannot be parsed, the menu shows a **Broken list** row; pick it and
the assistant will read the file, fix it, and report back.

## Limitations

- Entry names stay English by design; descriptions follow the UI language.
- Only the workspace-local `.dsh/quick-actions.json` is read.
- Built and tested on the Windows desktop app; other platforms are unverified.

## 中文简介

DeepSeek Harness 的 `/` 快捷指令插件：在输入框键入 `/` 即可从首组候选里挑选提示词模板，选中后将整段提示词直接填入输入框，纯前端运行，不发起额外模型请求或 RPC。

- 内置 21 条常用模板（Writing / Coding / Research / Session / Documents），支持中英文关键词检索（如 `/总结`、`/代码`、`/ppt`、`/debug`）。
- 在当前工作区创建 `.dsh/quick-actions.json` 可新增或按 `id` 覆盖内置条目，修改约 8 秒内生效；若 JSON 语法有误，菜单会显示 **Broken list** 行供一键排查修复。

## License

MIT
