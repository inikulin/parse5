---
'parse5': patch
'parse5-htmlparser2-tree-adapter': patch
---

Custom tree adapters again receive child moves in document order, so jsdom can detach each child without walking its preceding siblings when parsing fragments and misnested formatting elements.
