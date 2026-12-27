---
'parse5-htmlparser2-tree-adapter': patch
---

`getDocumentTypeNodeName` now reads the name of a doctype parsed by htmlparser2 from its declaration, so serializing such a document writes `<!DOCTYPE html>` instead of `<!DOCTYPE >`.
