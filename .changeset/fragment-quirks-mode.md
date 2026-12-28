---
'parse5': patch
---

`parseFragment` with a context element from a quirks mode document now parses in quirks mode, so a `<table>` no longer closes an open `<p>` there.
