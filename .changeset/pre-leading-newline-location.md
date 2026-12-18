---
'parse5': patch
---

With `sourceCodeLocationInfo` enabled, the text after the newline that is ignored at the start of `<pre>`, `<listing>`, and `<textarea>` now starts at the first kept character. Before, the location started at the ignored newline when both were in the same character token, so `startOffset` was off by one (two for CRLF) and `startLine`/`startCol` pointed at the previous line. A newline that comes from a character reference (such as `&#10;`) is now skipped as well: the text starts after the reference, on the same line.
