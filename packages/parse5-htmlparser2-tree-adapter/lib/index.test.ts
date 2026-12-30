import { it, assert } from 'vitest';
import { Document, ProcessingInstruction } from 'domhandler';
import { parseFragment, serialize } from 'parse5';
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

it('uses inclusive htmlparser2 end indices and exclusive parse5 end offsets', () => {
    // The last two paragraphs have no end tag.
    const source = '<p>Hello world</p><br><!--ok--><p>one<p>two';
    const fragment = parseFragment(source, { treeAdapter: adapter, sourceCodeLocationInfo: true });
    const [paragraph, br, comment, implied, open] = fragment.children;

    assert.ok(adapter.isElementNode(paragraph));
    for (const [node, expected] of [
        [paragraph, '<p>Hello world</p>'],
        [paragraph.children[0], 'Hello world'],
        [br, '<br>'],
        [comment, '<!--ok-->'],
        [implied, '<p>one'],
        [open, '<p>two'],
    ] as const) {
        assert.strictEqual(source.slice(node.startIndex!, node.endIndex! + 1), expected);
        assert.strictEqual(node.endIndex! + 1, node.sourceCodeLocation?.endOffset);
    }
});
