import { it, assert } from 'vitest';
import { Document, ProcessingInstruction } from 'domhandler';
import { serialize } from 'parse5';
import { adapter } from './index.js';

it.each([
    ['!DoCtYpE HtMl', '<!DOCTYPE html>'],
    ['!doctypehtml', '<!DOCTYPE html>'],
    ['!DOCTYPE HTML PUBLIC "-//W3C//DTD HTML 4.01//EN" "example.dtd"', '<!DOCTYPE html>'],
    ['!DOCTYPE \u{0130}', '<!DOCTYPE \u{0130}>'],
])('serializes the name of a doctype parsed by htmlparser2: %s', (data, expected) => {
    const document = new Document([new ProcessingInstruction('!doctype', data)]);

    assert.equal(serialize(document, { treeAdapter: adapter }), expected);
});

it('keeps a processing instruction when setting the doctype', () => {
    const instruction = new ProcessingInstruction('?xml', '?xml version="1.0"?');
    const document = new Document([instruction]);

    adapter.setDocumentType(document, 'html', '', '');

    assert.strictEqual(instruction.data, '?xml version="1.0"?');
    assert.ok(adapter.isDocumentTypeNode(document.childNodes[1]));
});
