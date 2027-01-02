---
'parse5-html-rewriting-stream': patch
---

`emitText` now escapes text when a raw text element is rewritten to a normal element, and after `emitEndTag` closes a raw text element.
