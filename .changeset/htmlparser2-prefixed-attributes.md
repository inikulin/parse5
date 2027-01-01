---
'parse5-htmlparser2-tree-adapter': patch
---

The htmlparser2 tree adapter now stores prefixed foreign attributes under their qualified name (for example `xlink:href`), so a plain attribute with the same local name on the same element is no longer dropped.
