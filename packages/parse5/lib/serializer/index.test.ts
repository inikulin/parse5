import { it, assert, describe } from 'vitest';
import { html, parse, parseFragment, serialize, serializeOuter, type DefaultTreeAdapterMap } from 'parse5';
import { generateSerializerTests } from 'parse5-test-utils/utils/generate-serializer-tests.js';
import { treeAdapters, generateTestsForEachTreeAdapter } from 'parse5-test-utils/utils/common.js';

generateSerializerTests('serializer', 'Serializer', serialize);

describe('serializer', () => {
    describe("Regression - Get text node's parent tagName only if it's an Element node (GH-38)", () => {
        it('serializes correctly', () => {
            const document = parse('<template>yo<div></div>42</template>');
            const treeAdapter: typeof treeAdapters.default = {
                ...treeAdapters.default,
                getTagName: (element: DefaultTreeAdapterMap['element']) => {
                    assert.ok(element.tagName);

                    return treeAdapters.default.getTagName(element);
                },
            };

            serialize(document, { treeAdapter });
        });
    });

    describe('serializeOuter', () => {
        it('serializes outerHTML correctly', () => {
            const document = parseFragment('<div><button>Hello</button></div>');
            const div = document.childNodes[0];
            assert.ok(treeAdapters.default.isElementNode(div));
            const serialized = serializeOuter(div);

            assert.equal(serialized, '<div><button>Hello</button></div>');
        });
    });

    it('serializes <template> elements inner content', () => {
        const document = parseFragment('<template><button>Hello</button></template>');
        const template = document.childNodes[0];
        assert.ok(treeAdapters.default.isElementNode(template));
        const serialized = serialize(template);

        assert.equal(serialized, '<button>Hello</button>');
    });

    it('serializes the children of void elements as the empty string (GH-289)', () => {
        const br = treeAdapters.default.createElement('br', html.NS.HTML, []);

        // Add child node to `br`, to make sure they are skipped.
        treeAdapters.default.appendChild(br, treeAdapters.default.createElement('div', html.NS.HTML, []));

        assert.equal(serialize(br), '');

        // If the namespace is not HTML, the serializer should not skip the children.
        const svgBr = treeAdapters.default.createElement('br', html.NS.SVG, []);
        treeAdapters.default.appendChild(svgBr, treeAdapters.default.createElement('div', html.NS.HTML, []));

        assert.equal(serialize(svgBr), '<div></div>');
    });

    it('restores the leading newline that the parser drops in <pre>, <textarea> and <listing>', () => {
        for (const tagName of ['pre', 'textarea', 'listing']) {
            const serialized = serialize(parse(`<${tagName}>\n\nA</${tagName}>`));

            assert.equal(serialized, `<html><head></head><body><${tagName}>\n\nA</${tagName}></body></html>`);

            // The point of the extra newline: the content has to survive a round trip.
            assert.equal(serialize(parse(serialized)), serialized);
        }
    });

    it('does not add a newline to <pre>, <textarea> or <listing> whose first child does not start with one', () => {
        assert.equal(serialize(parse('<pre>A</pre>')), '<html><head></head><body><pre>A</pre></body></html>');
        // The parser drops the only newline, so there is no content left to protect.
        assert.equal(serialize(parse('<pre>\n</pre>')), '<html><head></head><body><pre></pre></body></html>');
    });

    it('serializes unknown node to empty string', () => {
        const unknown = {} as never;
        assert.strictEqual(serialize(unknown), '');
        assert.strictEqual(serializeOuter(unknown), '');
    });
});

generateTestsForEachTreeAdapter('deep serialization', (treeAdapter) => {
    it.each(['serialize', 'serializeOuter'])('%s does not recurse', (method) => {
        const opening = '<x>'.repeat(20_000);
        const fragment = parseFragment(`${opening}text`, { treeAdapter });
        const expected = `${opening}text${'</x>'.repeat(20_000)}`;
        const actual =
            method === 'serialize'
                ? serialize(fragment, { treeAdapter })
                : serializeOuter(treeAdapter.getChildNodes(fragment)[0], { treeAdapter });
        assert.equal(actual, expected);
    });
});
