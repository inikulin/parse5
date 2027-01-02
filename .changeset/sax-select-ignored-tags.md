---
'parse5-sax-parser': patch
---

The SAX parser no longer applies tokenizer feedback for start tags that tree construction ignores inside a `<select>` element, so a `<pre>` there keeps its leading newline and a `<title>` there does not switch to RCDATA.
