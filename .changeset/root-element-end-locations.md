---
'parse5': patch
---

With `sourceCodeLocationInfo` enabled, unclosed `<body>` and `<frameset>` elements now end at EOF even when `<html>` is implicit or already closed, `<body>` closed by `</html>` keeps that end location in `<html>` fragment parses, and `</html>` after `</frameset>` now sets `<html>`'s `endTag` and end location.
