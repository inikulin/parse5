---
'parse5': patch
'parse5-htmlparser2-tree-adapter': patch
---

`parseFragment` with a context element from a quirks mode document now parses in quirks mode, so a `<table>` no longer closes an open `<p>` there. Tree adapters provide the mode through the new optional `getOwnerDocumentMode` method.
