import { it, assert, describe } from 'vitest';
import { outdent } from 'outdent';
import {
    type ParserOptions,
    type TreeAdapterTypeMap,
    parse,
    parseFragment,
    type DefaultTreeAdapterMap,
    type Token,
} from 'parse5';
import {
    generateLocationInfoParserTests,
    assertStartTagLocation,
    assertNodeLocation,
} from 'parse5-test-utils/utils/generate-location-info-parser-tests.js';
import { generateTestsForEachTreeAdapter, treeAdapters } from 'parse5-test-utils/utils/common.js';

generateLocationInfoParserTests('location-info-parser', (input: string, opts: ParserOptions<TreeAdapterTypeMap>) => ({
    node: parse(input, opts),
}));

generateTestsForEachTreeAdapter('location-info-parser', (treeAdapter) => {
    it('Regression - Incorrect LocationInfo.endOffset for implicitly closed <p> element (GH-109)', () => {
        const html = '<p>1<p class="2">3';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const firstP = treeAdapter.getChildNodes(fragment)[0];
        const firstPLocation = treeAdapter.getNodeSourceCodeLocation(firstP);

        assert.ok(firstPLocation);
        assert.strictEqual(html.substring(firstPLocation.startOffset, firstPLocation.endOffset), '<p>1');
    });

    it('Regression - endOffset of an element closed by a text token', () => {
        const html = '<head><title>x</title>Hello';

        const document = parse(html, { treeAdapter, sourceCodeLocationInfo: true });
        const htmlElement = treeAdapter.getChildNodes(document)[0];
        const head = treeAdapter.getChildNodes(htmlElement)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(head);

        assert.ok(location);
        assert.strictEqual(html.substring(location.startOffset, location.endOffset), '<head><title>x</title>');
        assert.strictEqual(location.endCol, location.endOffset + 1);
    });

    it('Regression - endOffset of a text element left open at the end of the input', () => {
        const html = '<div><script>x';

        const fragment = parseFragment(html, { treeAdapter, sourceCodeLocationInfo: true });
        const div = treeAdapter.getChildNodes(fragment)[0];
        const script = treeAdapter.getChildNodes(div)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(script);

        assert.ok(location);
        assert.strictEqual(html.substring(location.startOffset, location.endOffset), '<script>x');
        assert.strictEqual(location.endCol, html.length + 1);
    });

    it('Regression - Incorrect LocationInfo.endOffset for element with closing tag (GH-159)', () => {
        const html = '<i>1</i>2';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const firstChild = treeAdapter.getChildNodes(fragment)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(firstChild);

        assert.ok(location);
        assert.strictEqual(html.substring(location.startOffset, location.endOffset), '<i>1</i>');
    });

    it('Regression - Location info not exposed with parseFragment (GH-82)', () => {
        const html = '<html><head></head><body>foo</body></html>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const firstChild = treeAdapter.getChildNodes(fragment)[0];

        assert.ok(treeAdapter.getNodeSourceCodeLocation(firstChild));
    });

    it('Regression - location info mixin error when parsing <template> elements (GH-90)', () => {
        const html = '<template>hello</template>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        assert.doesNotThrow(() => {
            parseFragment(html, opts);
        });
    });

    it('Regression - location info not attached for empty attributes (GH-96)', () => {
        const html = '<div test-attr></div>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const firstChild = treeAdapter.getChildNodes(fragment)[0];

        assert.ok(treeAdapter.getNodeSourceCodeLocation(firstChild)?.attrs?.['test-attr']);
    });

    it('Regression - location line incorrect when a character is unconsumed (GH-151)', () => {
        const html = outdent`
          <html><body><script>
            var x = window.scrollY <
                100;
          </script>
          </body></html>
        `;

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const document = parse(html, opts);
        const htmlEl = treeAdapter.getChildNodes(document)[0];
        const bodyEl = treeAdapter.getChildNodes(htmlEl)[1];
        const scriptEl = treeAdapter.getChildNodes(bodyEl)[0];
        const scriptLocation = treeAdapter.getNodeSourceCodeLocation(scriptEl);

        assert.strictEqual(treeAdapter.getTagName(scriptEl), 'script');
        assert.equal(scriptLocation?.endTag?.startLine, 4);
    });

    it('counts a newline after an ampersand once', () => {
        const fragment = parseFragment('a &\n<b></b>', { treeAdapter, sourceCodeLocationInfo: true });
        const bEl = treeAdapter.getChildNodes(fragment)[1];

        assert.strictEqual(treeAdapter.getTagName(bEl), 'b');
        assert.equal(treeAdapter.getNodeSourceCodeLocation(bEl)?.startLine, 2);
    });

    it('Regression - location.startTag should be available if end tag is missing (GH-181)', () => {
        const html = '<p>test';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const p = treeAdapter.getChildNodes(fragment)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(p);

        assert.ok(location);
        assertNodeLocation(location, html, html, [html]);
        assertStartTagLocation(location, html, html, [html]);

        assert.ok(!location.endTag);
    });

    it('Regression - location.endTag should be available adjusted SVG elements (GH-352)', () => {
        const html = '<svg><foreignObject></foreignObject></svg>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const svg = treeAdapter.getChildNodes(fragment)[0];
        const foreignObject = treeAdapter.getChildNodes(svg)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(foreignObject);

        assert.ok(location && location.startTag && location.endTag);
        assert.strictEqual(
            html.slice(location.startTag.startOffset, location.endTag.endOffset),
            '<foreignObject></foreignObject>',
        );
    });

    it('Regression - Escaped script content has incorrect location info (GH-265)', () => {
        const html = '<script>"<!--";</script>';

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const fragment = parseFragment(html, opts);
        const script = treeAdapter.getChildNodes(fragment)[0];
        const location = treeAdapter.getNodeSourceCodeLocation(script);
        const textLocation = treeAdapter.getNodeSourceCodeLocation(treeAdapter.getChildNodes(script)[0]);

        assert.ok(location && textLocation);
        assertNodeLocation(location, html, html, [html]);
        assertStartTagLocation(location, html, html, [html]);

        assertNodeLocation(textLocation, html.slice(8, 15), html, [html]);
    });

    it("Should use the HTML element's position for BODY, if BODY isn't closed", () => {
        const html = outdent`
          <html>
            <body>
              <p>test</p>
          </html>
          <!-- comment -->
        `;

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const document = parse(html, opts);
        const htmlEl = treeAdapter.getChildNodes(document)[0];
        const bodyEl = treeAdapter.getChildNodes(htmlEl)[1];

        const htmlLocation = treeAdapter.getNodeSourceCodeLocation(htmlEl);
        const bodyLocation = treeAdapter.getNodeSourceCodeLocation(bodyEl);

        assert.ok(htmlLocation?.endTag && bodyLocation);

        // HTML element's end tag's start location should be BODY's end location
        assert.strictEqual(htmlLocation.endTag.startOffset, bodyLocation.endOffset);
        assert.strictEqual(htmlLocation.endTag.startLine, bodyLocation.endLine);
        assert.strictEqual(htmlLocation.endTag.startCol, bodyLocation.endCol);

        // The HTML element's location should not be the location of EOF
        assert.notStrictEqual(htmlLocation.endOffset, html.length);
    });

    it('Should set HTML location to EOF if no end tag is supplied', () => {
        const html = outdent`
          <html>
            <body>
              <p>test</p>
              <!-- comment -->
        `;

        const opts = {
            treeAdapter,
            sourceCodeLocationInfo: true,
        };

        const document = parse(html, opts);
        const htmlEl = treeAdapter.getChildNodes(document)[0];
        const bodyEl = treeAdapter.getChildNodes(htmlEl)[1];

        const htmlLocation = treeAdapter.getNodeSourceCodeLocation(htmlEl);
        const bodyLocation = treeAdapter.getNodeSourceCodeLocation(bodyEl);

        assert.ok(htmlLocation && bodyLocation);
        assert.strictEqual(htmlLocation.endOffset, html.length);
        assert.strictEqual(bodyLocation.endOffset, html.length);
    });

    it('Should keep the end of <head> when it is re-opened for an element after </head>', () => {
        const html = '<head></head>\n<script></script>';
        const document = parse(html, { treeAdapter, sourceCodeLocationInfo: true });
        const head = treeAdapter.getChildNodes(treeAdapter.getChildNodes(document)[0])[0];
        const location = treeAdapter.getNodeSourceCodeLocation(head);

        assert.ok(location);
        assert.strictEqual(html.substring(location.startOffset, location.endOffset), '<head></head>');
    });

    it('Should end a <form> in a table after its start tag', () => {
        const html = '<table><form action="x"><tr>';
        const fragment = parseFragment(html, { treeAdapter, sourceCodeLocationInfo: true });
        const form = treeAdapter.getChildNodes(treeAdapter.getChildNodes(fragment)[0])[0];
        const location = treeAdapter.getNodeSourceCodeLocation(form);

        assert.ok(location);
        assert.strictEqual(html.substring(location.startOffset, location.endOffset), '<form action="x">');
    });

    type Row = [
        html: string,
        tagName: string,
        expectedText: string,
        // `[startLine, startCol, startOffset]`
        expectedStart: [number, number, number],
        // The source the text node's location points at.
        expectedSource: string,
    ];

    const rows: Row[] = [
        // The ignored newline is the whole token.
        ['<pre>\nfoo</pre>', 'pre', 'foo', [2, 1, 6], 'foo'],
        // The ignored newline and the text share a token. The source writes the newline as LF, CRLF or CR.
        ['<pre>\n\nfoo</pre>', 'pre', '\nfoo', [2, 1, 6], '\nfoo'],
        ['<pre>\r\n\r\nfoo</pre>', 'pre', '\nfoo', [2, 1, 7], '\r\nfoo'],
        ['<pre>\r\rfoo</pre>', 'pre', '\nfoo', [2, 1, 6], '\rfoo'],
        ['<p>a</p><pre>\n\nfoo</pre>', 'pre', '\nfoo', [2, 1, 14], '\nfoo'],
        // A reference later in the same token doesn't move the start either.
        ['<pre>\n&#10;foo</pre>', 'pre', '\nfoo', [2, 1, 6], '&#10;foo'],
        // The ignored newline is a character reference, which has no line break: the text stays on the same line.
        // The rows cover <textarea> and <listing> as well as the decimal, hex, named and semicolon-less spellings.
        ['<pre>&#10; x</pre>', 'pre', ' x', [1, 11, 10], ' x'],
        ['<textarea>&#x0a; x</textarea>', 'textarea', ' x', [1, 17, 16], ' x'],
        ['<listing>&NewLine; x</listing>', 'listing', ' x', [1, 19, 18], ' x'],
        ['<pre>&#10 x</pre>', 'pre', ' x', [1, 10, 9], ' x'],
    ];

    for (const [html, tagName, expectedText, expectedStart, expectedSource] of rows) {
        it(`Location of the text after the newline ignored at the start of <${tagName}>: ${JSON.stringify(html)}`, () => {
            const fragment = parseFragment(html, { treeAdapter, sourceCodeLocationInfo: true });
            const element = treeAdapter
                .getChildNodes(fragment)
                .find((node) => treeAdapter.getTagName(node) === tagName)!;
            const text = treeAdapter.getChildNodes(element)[0];
            const location = treeAdapter.getNodeSourceCodeLocation(text);
            const [startLine, startCol, startOffset] = expectedStart;

            assert.strictEqual(treeAdapter.getTextNodeContent(text), expectedText);
            assert.ok(location);
            assert.strictEqual(
                location.startLine,
                startLine,
                'startLine should be the line of the first kept character',
            );
            assert.strictEqual(
                location.startCol,
                startCol,
                'startCol should be the column of the first kept character',
            );
            assert.strictEqual(
                location.startOffset,
                startOffset,
                'startOffset should point to the first kept character',
            );
            assert.strictEqual(location.endOffset, html.lastIndexOf('</'));
            assert.strictEqual(html.substring(location.startOffset, location.endOffset), expectedSource);
        });
    }
});

describe('location-info-parser', () => {
    it('Updating node source code location (GH-314)', () => {
        const sourceCodeLocationSetter = {
            setNodeSourceCodeLocation(
                node: DefaultTreeAdapterMap['node'],
                location: Token.ElementLocation | null,
            ): void {
                node.sourceCodeLocation =
                    location === null
                        ? null
                        : {
                              startLine: location.startLine * 2,
                              startCol: location.startCol * 2,
                              startOffset: location.startOffset * 2,
                              endLine: location.endLine * 2,
                              endCol: location.endCol * 2,
                              endOffset: location.endOffset * 2,
                          };
            },
            updateNodeSourceCodeLocation(
                node: DefaultTreeAdapterMap['node'],
                endLocation: Token.ElementLocation,
            ): void {
                if (node.sourceCodeLocation) {
                    node.sourceCodeLocation = {
                        ...node.sourceCodeLocation,
                        endLine: endLocation.endLine * 2,
                        endCol: endLocation.endCol * 2,
                        endOffset: endLocation.endOffset * 2,
                    };
                }
            },
        };
        const treeAdapter = { ...treeAdapters.default, ...sourceCodeLocationSetter };
        const document = parse('<!doctype><body>Testing location</body>', {
            treeAdapter,
            sourceCodeLocationInfo: true,
        });
        const [doctype, html] = document.childNodes;
        assert.ok(treeAdapters.default.isElementNode(html));
        const [head, body] = html.childNodes;
        assert.ok(treeAdapters.default.isElementNode(body));
        const [text] = body.childNodes;

        assert.deepEqual(doctype.sourceCodeLocation, {
            startLine: 2,
            startCol: 2,
            startOffset: 0,
            endLine: 2,
            endCol: 22,
            endOffset: 20,
        });
        assert.strictEqual(html.sourceCodeLocation, null);
        assert.strictEqual(head.sourceCodeLocation, null);
        assert.deepEqual(body.sourceCodeLocation, {
            startLine: 2,
            startCol: 22,
            startOffset: 20,
            endLine: 2,
            endCol: 80,
            endOffset: 78,
        });
        assert.deepEqual(text.sourceCodeLocation, {
            startLine: 2,
            startCol: 34,
            startOffset: 32,
            endLine: 2,
            endCol: 66,
            endOffset: 64,
        });
    });
});
