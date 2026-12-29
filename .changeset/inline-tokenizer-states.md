---
'parse5': patch
---

The tokenizer's states and code points are now compiled to plain numbers. The published build used to look them up in an object for every character, so parsing is now faster.
