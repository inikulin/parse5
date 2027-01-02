# parse5

## 8.1.2

### Patch Changes

- 96d2187: A `</form>` end tag is now ignored when the form it would close is no longer open, instead of closing an open `<p>` element.
- 2a1e5ad: The parser now uses the open-element stack's index when looking up a form by identity.
- 7983cb2: A `<form>` start tag directly in a table inside a `<template>` is now inserted instead of ignored.
- 41eff8a: The preprocessor now returns printable ASCII characters without the line break, surrogate and control character checks.
- df698a6: Each NUL character inside `<svg>` or `<math>` now becomes its own U+FFFD replacement character, instead of a run of NULs collapsing into one.
- 96cb610: A stray table end tag inside a `<template>` in a table no longer closes the template and moves the content after it into the body.
- bac9bc1: The fragment parser and the SAX parser now share the tag-to-state mapping for HTML text content, so changes to that mapping only need to be made once. The fragment parser still honors its scripting option for `noscript`. The SAX parser treats scripting as enabled and requires the matching `parse5` patch release or later in its declared range.
