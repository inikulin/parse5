---
'parse5-html-rewriting-stream': patch
---

`RewritingStream#stop()` now passes the rest of the input through unchanged, as documented, instead of dropping it.
