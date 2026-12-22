---
'parse5': patch
---

Serializing a `<pre>`, `<textarea>`, or `<listing>` element whose text starts with a newline now emits an extra newline after the start tag, so the leading newline is not lost when the output is parsed again.
