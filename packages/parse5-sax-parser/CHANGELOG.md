# parse5-sax-parser

## 8.0.2

### Patch Changes

- 7083b37: The SAX parser skips a leading newline only when the preceding token is a `<pre>`, `<listing>`, or `<textarea>` start tag.
- 1642e35: The SAX parser skips the leading newline after a `<pre>` or `<listing>` start tag that ends SVG/MathML content, as in `<svg><pre>`.
- df698a6: Each NUL character inside `<svg>` or `<math>` now becomes its own U+FFFD replacement character, instead of a run of NULs collapsing into one.
- bac9bc1: The fragment parser and the SAX parser now share the tag-to-state mapping for HTML text content, so changes to that mapping only need to be made once. The fragment parser still honors its scripting option for `noscript`. The SAX parser treats scripting as enabled and requires the matching `parse5` patch release or later in its declared range.
- Updated dependencies [96d2187]
- Updated dependencies [2a1e5ad]
- Updated dependencies [7983cb2]
- Updated dependencies [41eff8a]
- Updated dependencies [df698a6]
- Updated dependencies [96cb610]
- Updated dependencies [bac9bc1]
    - parse5@8.1.2
