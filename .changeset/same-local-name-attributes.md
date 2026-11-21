---
'parse5-htmlparser2-tree-adapter': patch
---

When an SVG/MathML element has both `href` and `xlink:href`, the htmlparser2 tree adapter now keeps `href` in either order. Other pairs that share a local name, such as `title` and `xlink:title`, still keep the later attribute.
