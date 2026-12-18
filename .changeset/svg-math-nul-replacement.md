---
'parse5': patch
'parse5-sax-parser': patch
---

Each NUL character inside `<svg>` or `<math>` now becomes its own U+FFFD replacement character, instead of a run of NULs collapsing into one.
