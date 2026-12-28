---
'parse5-html-rewriting-stream': patch
---

`RewritingStream#stop()` now writes the rest of the input to the output unchanged, as `SAXParser#stop()` does, instead of dropping it.
