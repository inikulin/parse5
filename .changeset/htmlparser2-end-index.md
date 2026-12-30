---
'parse5-htmlparser2-tree-adapter': patch
---

Use inclusive `endIndex` values to match htmlparser2 when `sourceCodeLocationInfo` is enabled. The `endOffset` in the parse5 source location remains exclusive.
