---
'parse5': patch
'parse5-sax-parser': patch
---

The fragment parser and the SAX parser now share the tag-to-state mapping for HTML text content, so changes to that mapping only need to be made once. The fragment parser still honors its scripting option for `noscript`. The SAX parser treats scripting as enabled and requires the matching `parse5` patch release or later in its declared range.
