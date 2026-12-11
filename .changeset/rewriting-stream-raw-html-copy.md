---
'parse5-html-rewriting-stream': patch
---

`RewritingStream` listeners that keep a token's raw HTML no longer keep the whole input chunk it came from in memory.
