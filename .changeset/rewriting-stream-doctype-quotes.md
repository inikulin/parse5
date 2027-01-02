---
'parse5-html-rewriting-stream': patch
---

`emitDoctype` no longer writes `null` for a doctype without a name, and quotes an identifier that contains `"` with `'`.
