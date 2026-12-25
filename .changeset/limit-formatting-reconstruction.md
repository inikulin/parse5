---
'parse5': patch
---

A small HTML document could exhaust memory while parse5 repaired formatting, or make the serialized output grow with the square of its size. This patch limits the elements and attributes copied during repair, and the length of the copied attribute names and values. When a repair exceeds the available allowance, parsing continues silently. Formatting can resume later. Browsers don’t limit these copies, so past the limit the tree can differ from a browser’s, including how later markup is parsed. This can affect older pages that rely on repeated formatting repair. ([#1995](https://github.com/inikulin/parse5/issues/1995))
