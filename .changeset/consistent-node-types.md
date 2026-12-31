---
'parse5': major
'parse5-parser-stream': major
'parse5-plain-text-conversion-stream': major
---

TypeScript now rejects a tree adapter whose node types don't fit together, for example one whose elements aren't parent nodes. This applies to `TreeAdapter` and to everything that takes a type map: `parse`, `parseFragment`, `serialize`, `serializeOuter`, their options, `ElementCreationContext`, the `Parser` class and the parser streams. If your type map is rejected, check that `node` includes every other type, documents and fragments too. Nothing changes at run time. The new `ConsistentTypeMap` type describes the rules.
