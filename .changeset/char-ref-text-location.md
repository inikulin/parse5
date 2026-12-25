---
'parse5': patch
---

Start the location of text at the `&` of a character reference that follows text of another kind, such as the ignored newline after `<pre>` or a NUL character, instead of at the reference's last character.
