# parse5

## 8.1.2

### Patch Changes

- 96d2187: A `</form>` end tag is now ignored when the form it would close is no longer open, instead of closing an open `<p>` element.
- df698a6: Each NUL character inside `<svg>` or `<math>` now becomes its own U+FFFD replacement character, instead of a run of NULs collapsing into one.
