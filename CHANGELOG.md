# Changelog

## 1.0.1

**Fix: the web boot failed whenever this plugin was enabled.**

The browser bundle registered its factory under `dsh-quick-actions` while the
package is `dsh-antigravity-quick-actions`. The DSH client module loader keys
each package's entry by its package name, so the row stayed unsatisfied, the
loader executed the bundle a second time from the fallback URL, and the second
registration tripped the duplicate-factory guard:

```
client-modules: duplicate factory registration for "dsh-quick-actions" (bundle executed twice without invalidate?)
client-modules: dsh-antigravity-quick-actions import failed
```

That error was fatal during page boot: DSH reported the failure and could fall
back to safe mode.

- `client.js` now registers `id: 'dsh-antigravity-quick-actions'`, matching the
  package name.
- `npm test` now evaluates `client.js` against a stubbed page facade and fails if
  the bundle registers more than once, or under an id other than the package
  name. `prepublishOnly` runs it before every publish.
- `examples/quick-actions.json` is now part of the published package (the README
  linked it but it was missing from the tarball).

No behaviour change to the `/` menu itself.

## 1.0.0

First published version: a `/` menu source with 21 built-in recipes across
Writing / Coding / Research / Session / Documents, an English key plus a
description in the UI language, workspace support for
`.dsh/quick-actions.json`, and a **Broken list** row that offers to repair a
malformed catalog file.
