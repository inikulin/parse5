---
'parse5-parser-stream': patch
---

`ParserStream#end()` now returns the stream, as `Writable#end()` does, so calls can be chained.
