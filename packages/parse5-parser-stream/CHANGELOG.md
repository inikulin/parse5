# parse5-parser-stream

## 8.1.2

### Patch Changes

- dfcb87d: `ParserStream#end()` now returns the stream, as `Writable#end()` does, so calls can be chained.
- ea33d18: Fix how `ParserStream` ends its input:

    - Writes that are still queued when `end()` is called, such as behind a suspended script, are now parsed as one input instead of ending the document at the first of them.
    - `end(callback)` now finishes parsing before it calls back. Before, `write('<p>hello')` followed by `end(callback)` gave `<p></p>`.
    - When no write marks the end of the input, as with `end(callback)` or a subclass that changes or batches chunks, parsing finishes after a subclass's own `_final()`. Read the document in the end callback or on `finish`. A subclass that lengthens chunks can still mark the end too early.

- Updated dependencies [96d2187]
- Updated dependencies [2a1e5ad]
- Updated dependencies [7983cb2]
- Updated dependencies [41eff8a]
- Updated dependencies [df698a6]
- Updated dependencies [96cb610]
- Updated dependencies [bac9bc1]
    - parse5@8.1.2
