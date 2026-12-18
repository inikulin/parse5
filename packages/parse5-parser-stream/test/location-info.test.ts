import { it, assert } from 'vitest';
import { ParserStream } from '../lib/index.js';
import { generateLocationInfoParserTests } from 'parse5-test-utils/utils/generate-location-info-parser-tests.js';
import { generateTestsForEachTreeAdapter } from 'parse5-test-utils/utils/common.js';
import { parseChunked } from './utils/parse-chunked.js';

generateLocationInfoParserTests('location-info', (input, opts) =>
    // NOTE: because of performance use bigger chunks here
    parseChunked({ input }, opts, 100, 400),
);

generateTestsForEachTreeAdapter('location-info', (treeAdapter) => {
    it('Regression - location info for the implicitly generated <body>, <html> and <head> (GH-44)', () => {
        const html = '</head><div class="test"></div></body></html>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const document = parseChunked({ input: html }, opts).node;
        const htmlEl = treeAdapter.getChildNodes(document)[0];
        const headEl = treeAdapter.getChildNodes(htmlEl)[0];
        const bodyEl = treeAdapter.getChildNodes(htmlEl)[1];

        assert.strictEqual(treeAdapter.getNodeSourceCodeLocation(htmlEl), null);
        assert.strictEqual(treeAdapter.getNodeSourceCodeLocation(headEl), null);
        assert.strictEqual(treeAdapter.getNodeSourceCodeLocation(bodyEl), null);
    });

    it.each([
        [['<pre>&#1', '0; x</pre>'], 11, 10],
        [['<pre>&#10', ' x</pre>'], 10, 9],
    ] as const)(
        'locates the text after an ignored reference newline when a chunk ends inside the reference: %j',
        (chunks, startCol, startOffset) => {
            const stream = new ParserStream({ treeAdapter, sourceCodeLocationInfo: true });

            for (const chunk of chunks) {
                stream.write(chunk);
            }

            stream.end();

            const html = chunks.join('');
            const htmlElement = treeAdapter.getChildNodes(stream.document)[0];
            const bodyElement = treeAdapter.getChildNodes(htmlElement)[1];
            const preElement = treeAdapter.getChildNodes(bodyElement)[0];
            const text = treeAdapter.getChildNodes(preElement)[0];
            const location = treeAdapter.getNodeSourceCodeLocation(text);

            assert.strictEqual(treeAdapter.getTextNodeContent(text), ' x');
            assert.ok(location);
            assert.strictEqual(location.startLine, 1);
            assert.strictEqual(location.startCol, startCol);
            assert.strictEqual(location.startOffset, startOffset);
            // The location points at the kept text, not at the reference.
            assert.strictEqual(html.slice(location.startOffset, location.endOffset), ' x');
        },
    );
});
