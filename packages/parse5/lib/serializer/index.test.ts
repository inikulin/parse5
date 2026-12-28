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

    it('serializes the public and system identifiers of a doctype', () => {
        assert.equal(
            serialize(
                parse('<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN" "http://www.w3.org/TR/html4/strict.dtd">'),
            ),
            '<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN" "http://www.w3.org/TR/html4/strict.dtd"><html><head></head><body></body></html>',
        );
        assert.equal(
            serialize(parse('<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN">')),
            '<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.01//EN"><html><head></head><body></body></html>',
        );
        assert.equal(
            serialize(parse('<!DOCTYPE html SYSTEM "http://www.w3.org/DTD/HTML4-strict.dtd">')),
            '<!DOCTYPE html SYSTEM "http://www.w3.org/DTD/HTML4-strict.dtd"><html><head></head><body></body></html>',
        );
        // An identifier containing a double quote is written with single quotes.
        assert.equal(
            serialize(parse("<!DOCTYPE html PUBLIC 'a\"b' 'c'>")),
            '<!DOCTYPE html PUBLIC \'a"b\' "c"><html><head></head><body></body></html>',
        );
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
