---
'parse5-htmlparser2-tree-adapter': major
---

With `sourceCodeLocationInfo`, the `endIndex` of a node is now the index of its last character, as in htmlparser2: `source.slice(node.startIndex, node.endIndex + 1)`. Code that used `endIndex` as an exclusive end has to add 1, or read `node.sourceCodeLocation.endOffset`, which is unchanged and exclusive.
