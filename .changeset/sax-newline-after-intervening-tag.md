---
'parse5-sax-parser': patch
---

The SAX parser skips a leading newline only when the preceding token is a `<pre>`, `<listing>`, or `<textarea>` start tag.
