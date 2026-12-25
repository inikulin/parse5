---
'parse5-parser-stream': patch
---

`ParserStream` now parses writes that are still queued when `end()` is called, such as behind a suspended script, as one input instead of ending the document at the first of them.
