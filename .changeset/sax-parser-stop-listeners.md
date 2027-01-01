---
'parse5-sax-parser': patch
'parse5-html-rewriting-stream': patch
---

Listeners are no longer called after `stop()`. When a `text` listener called it, the tag or comment after the text was still emitted.
