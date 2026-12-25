---
'parse5-parser-stream': patch
---

Fix how `ParserStream` ends its input:

- Writes that are still queued when `end()` is called, such as behind a suspended script, are now parsed as one input instead of ending the document at the first of them.
- `end(callback)` now finishes parsing before it calls back. Before, `write('<p>hello')` followed by `end(callback)` gave `<p></p>`.
- When no write marks the end of the input, as with `end(callback)` or a subclass that changes or batches chunks, parsing finishes after a subclass's own `_final()`. Read the document in the end callback or on `finish`. A subclass that lengthens chunks can still mark the end too early.
