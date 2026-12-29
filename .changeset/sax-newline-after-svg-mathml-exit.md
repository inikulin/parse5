---
'parse5-sax-parser': patch
---

The SAX parser skips the leading newline after a `<pre>` or `<listing>` start tag that ends SVG/MathML content, as in `<svg><pre>`.
