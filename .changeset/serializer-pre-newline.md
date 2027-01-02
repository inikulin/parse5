---
'parse5': patch
---

The serializer now restores the newline that the parser drops after a `<pre>`, `<textarea>` or `<listing>` start tag, so content keeps its leading newline when the output is parsed again.
