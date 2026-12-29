import { it, assert, describe, expectTypeOf } from 'vitest';
import { serialize, type DefaultTreeAdapterMap, type DefaultTreeAdapterTypes } from 'parse5';
import { PlainTextConversionStream } from '../lib/index.js';
import { generateTestsForEachTreeAdapter } from 'parse5-test-utils/utils/common.js';

generateTestsForEachTreeAdapter('plain-test-conversion-stream', (treeAdapter) => {
    it('Plain text conversion stream', () => {
        const converter = new PlainTextConversionStream({ treeAdapter });

        converter.write('Hey');
        converter.write('\r\nyo');
        converter.write('\u0000');
        converter.end('<html><head><body>');

        const result = serialize(converter.document, { treeAdapter });

        assert.strictEqual(
            result,
            '<html><head></head><body><pre>\nHey\nyo\uFFFD&lt;html&gt;&lt;head&gt;&lt;body&gt;</pre></body></html>',
        );
    });
});

describe('plain-text-conversion-stream', () => {
    it('Should not accept binary input (GH-269)', () => {
        const stream = new PlainTextConversionStream();
        const buf = Buffer.from('test');

        assert.throws(() => stream.write(buf), TypeError);
    });
});

it('rejects type maps with inconsistent node types', () => {
    type TextElements = Omit<DefaultTreeAdapterMap, 'element'> & { element: DefaultTreeAdapterTypes.TextNode };

    // @ts-expect-error -- elements must be able to contain child nodes
    expectTypeOf(() => new PlainTextConversionStream<TextElements>()).toBeFunction();
});
