# parse5-sax-parser

## 8.0.2

### Patch Changes

- 7083b37: The SAX parser skips a leading newline only when the preceding token is a `<pre>`, `<listing>`, or `<textarea>` start tag.
- 1642e35: The SAX parser skips the leading newline after a `<pre>` or `<listing>` start tag that ends SVG/MathML content, as in `<svg><pre>`.
- df698a6: Each NUL character inside `<svg>` or `<math>` now becomes its own U+FFFD replacement character, instead of a run of NULs collapsing into one.
- Updated dependencies [96d2187]
- Updated dependencies [df698a6]
    - parse5@8.1.2
