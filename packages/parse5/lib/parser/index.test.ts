import { it, assert, describe, beforeEach, afterEach, vi, expect } from 'vitest';
import {
    parseFragment,
    parse,
    InsertionMode,
    serialize,
    defaultTreeAdapter,
    html,
    type ElementCreationContext,
    type TreeAdapter,
    type DefaultTreeAdapterMap,
    type ParserErrorHandler,
} from 'parse5';
import type { CommentNode, Element, TextNode } from '../tree-adapters/default.js';
import { generateParsingTests } from 'parse5-test-utils/utils/generate-parsing-tests.js';
import { treeAdapters } from 'parse5-test-utils/utils/common.js';

function bodyText(input: string): string {
    const document = parse(input);
    const htmlEl = document.childNodes[0] as Element;
    const body = htmlEl.childNodes[1] as Element;
    const text = body.childNodes[0] as TextNode;
    return text.value;
}

generateParsingTests('parser', 'Parser', {}, (test, opts) => ({
    node: test.fragmentContext ? parseFragment(test.fragmentContext, test.input, opts) : parse(test.input, opts),
}));

describe('parser', () => {
    it('Regression - HTML5 Legacy Doctype Misparsed with htmlparser2 tree adapter (GH-45)', () => {
        const input = '<!DOCTYPE html SYSTEM "about:legacy-compat"><html><head></head><body>Hi there!</body></html>';
        const document = parse(input, { treeAdapter: treeAdapters.htmlparser2 });

        assert.ok(treeAdapters.htmlparser2.isDocumentTypeNode(document.childNodes[0]));
        assert.strictEqual(document.childNodes[0].data, '!DOCTYPE html SYSTEM "about:legacy-compat"');
    });

    // TODO: upstream to html5lib-tests
    describe('foreign elements do not select an insertion mode', () => {
        it.each([
            [
                '<table><td><svg><select><desc><table></table><td>x',
                '<table><tbody><tr><td><svg><select><desc><table></table></desc></select></svg></td><td>x</td></tr></tbody></table>',
            ],
            [
                '<svg><template><desc><table></table>x<p>y',
                '<svg><template><desc><table></table>x<p>y</p></desc></template></svg>',
            ],
            [
                '<table><svg><template><desc><select><template></template><td>x',
                '<svg><template><desc><select><template></template></select></desc></template></svg><table><tbody><tr><td>x</td></tr></tbody></table>',
            ],
        ])('%s', (input, expected) => {
            expect(serialize(parse(input))).toBe(`<html><head></head><body>${expected}</body></html>`);
        });

        it('foreign fragment context', () => {
            const svg = parseFragment('<svg><select>').childNodes[0] as Element;
            const fragment = parseFragment(svg.childNodes[0] as Element, '<p><table></table><div>x');

            expect(serialize(fragment)).toBe('<p></p><table></table><div>x</div>');
        });
    });

    // TODO: upstream to html5lib-tests
    it.each([
        // U+212A KELVIN SIGN is not an ASCII upper alpha: `toLowerCase` turns it into "k".
        ['<svg><a\u212A><desc></a\u212A>x', '<svg><a\u212A><desc></desc></a\u212A>x</svg>'],
        ['<svg><a\u212A><desc></ak>x', '<svg><a\u212A><desc>x</desc></a\u212A></svg>'],
    ])('foreign end tags are matched ASCII case-insensitively - %s', (input, expected) => {
        expect(serialize(parseFragment(input))).toBe(expected);
    });

    // TODO: upstream to html5lib-tests
    it('an unmatched foreign end tag at the root of a fragment is handed to the HTML rules', () => {
        const div = parseFragment('<div>').childNodes[0] as Element;
        const fragment = parseFragment(div, '<div><form></div><svg></form></svg><form>x');

        expect(serialize(fragment)).toBe('<div><form></form></div><svg></svg><form>x</form>');
    });

    it('a foreign `form` ancestor of the fragment context is not the form element pointer', () => {
        const svg = parseFragment('<svg><form><desc>').childNodes[0] as Element;
        const form = svg.childNodes[0] as Element;
        const fragment = parseFragment(form.childNodes[0] as Element, '<form>x');

        expect(serialize(fragment)).toBe('<form>x</form>');
    });

    describe("Regression - Don't inherit from Object when creating collections (GH-119)", () => {
        beforeEach(() => {
            // @ts-expect-error Adding unknown prototype method
            Object.prototype.heyYo = 123; // oxlint-disable-line no-extend-native -- Exercise inherited properties.
        });

        afterEach(() => {
            // @ts-expect-error Deleting unknown prototype property
            delete Object.prototype.heyYo;
        });

        it('parses correctly', () => {
            const fragment = parseFragment('<div id="123">', {
                treeAdapter: treeAdapters.htmlparser2,
            });

            assert.ok(treeAdapters.htmlparser2.isElementNode(fragment.childNodes[0]));
            assert.strictEqual(treeAdapters.htmlparser2.getAttrList(fragment.childNodes[0]).length, 1);
        });
    });

    it('Regression - DOCTYPE empty fields (GH-236)', () => {
        const document = parse('<!DOCTYPE>');
        const doctype = document.childNodes[0];

        expect(doctype).toHaveProperty('name', '');
        expect(doctype).toHaveProperty('publicId', '');
        expect(doctype).toHaveProperty('systemId', '');
    });

    // TODO: upstream to html5lib-tests
    it.each([
        // The last `<b>` removes the second one from the list of active formatting elements (Noah's Ark clause).
        // When that `b` is the current node, `</b>` only pops it: `<b id=1>` stays open.
        ['<b id=1><b><b><b><b></b></b></b></b>x', '<b id="1"><b><b><b><b></b></b></b></b>x</b>'],
        [
            '<b id=1><svg><desc><b><b><b><b></b></b></b></b>x',
            '<b id="1"><svg><desc><b><b><b><b></b></b></b></b>x</desc></svg></b>',
        ],
        // `<b id=1>` itself is not in scope, although another `b` is.
        [
            '<b id=1><svg><desc><b><b><b><b></b></b></b><i></b>x',
            '<b id="1"><svg><desc><b><b><b><b></b></b></b><i>x</i></b></desc></svg></b>',
        ],
    ])('adoption agency picks the right formatting element - %s', (input, expected) => {
        expect(serialize(parseFragment(input))).toBe(expected);
    });

    // TODO: upstream to html5lib-tests
    it('</form> is ignored if the form element pointer is not in scope', () => {
        // The pointer is `<form id=b>`, which is not on the stack anymore. `<form id=a>` being in scope is irrelevant.
        const document = parse('<form id=a><table></form><form id=b></table><p>x</form>y');

        expect(serialize(document)).toBe(
            '<html><head></head><body><form id="a"><table><form id="b"></form></table><p>xy</p></form></body></html>',
        );
    });

    // TODO: upstream to html5lib-tests
    it.each([
        ['<template><table><form></table>', '<template><table><form></form></table></template>'],
        // The form element pointer is ignored inside a template, so an open `form` does not make the nested one go away.
        ['<form><template><table><form></table>', '<form><template><table><form></form></table></template></form>'],
        // Outside a template the `form` becomes the form element pointer, so a second one is still dropped.
        ['<table><form><form>', '<table><form></form></table>'],
        ['<template><table><form><form></table>', '<template><table><form></form><form></form></table></template>'],
    ])('a form start tag in a table inside a template is inserted - %s', (input, expected) => {
        expect(serialize(parseFragment(input))).toBe(expected);
    });

    it('Regression - CRLF inside </noscript> (GH-710)', () => {
        const onParseError = vi.fn<ParserErrorHandler>();
        parse('<!doctype html><noscript>foo</noscript\r\n>', { onParseError });

        expect(onParseError).not.toHaveBeenCalled();
    });

    // TODO: upstream to html5lib-tests
    it('unmatched table section end tag does not close the row', () => {
        expect(serialize(parseFragment('<table><tr><td>a</td></tfoot><td>b'))).toBe(
            '<table><tbody><tr><td>a</td><td>b</td></tr></tbody></table>',
        );
    });

    it('Regression - numeric character reference for CR treated as whitespace (GH-1828)', () => {
        // &#32; is whitespace and does not insert a text node before body content.
        assert.strictEqual(bodyText('&#13;A'), bodyText('&#32;A'));
        assert.strictEqual(bodyText('&#x0D;A'), bodyText('&#32;A'));
        assert.ok(!bodyText('&#13;A').includes('\r'));
        assert.strictEqual(bodyText('&#13;A'), 'A');
    });

    // TODO: upstream to html5lib-tests
    it('end tag in body must not match a foreign element with the same tag ID', () => {
        // `<svg desc>` is foreign, so `</desc>` must not close the open `<b>`.
        const document = parse('<svg><desc><b>x</desc>y');

        const htmlElement = document.childNodes[0] as Element;
        const body = htmlElement.childNodes[1] as Element;
        const svg = body.childNodes[0] as Element;
        const desc = svg.childNodes[0] as Element;
        const b = desc.childNodes[0] as Element;

        expect(b.nodeName).toBe('b');
        expect(b.childNodes).toHaveLength(1);
        expect(b.childNodes[0].nodeName).toBe('#text');
        expect((b.childNodes[0] as TextNode).value).toBe('xy');
    });

    // TODO: upstream to html5lib-tests
    it('implied end tags are not generated for foreign elements', () => {
        const fragment = parseFragment('<form><svg><option></form><g>');

        assert.strictEqual(serialize(fragment), '<form><svg><option><g></g></option></svg></form>');
    });

    // TODO: upstream to html5lib-tests
    it('replaces every NUL in foreign content', () => {
        expect(serialize(parseFragment('<svg>\0\0\0</svg>'))).toBe(`<svg>${'\uFFFD'.repeat(3)}</svg>`);
    });

    // TODO: upstream to html5lib-tests
    it.each([
        // Adoption agency: `<search>` becomes the furthest block.
        ['<a><search>x</a>y', '<a></a><search><a>x</a>y</search>'],
        // `<li>`, `<dd>` and `<dt>` start tags stop at a special element.
        ['<li>a<search><li>b', '<li>a<search><li>b</li></search></li>'],
        ['<dd>a<search><dt>b', '<dd>a<search><dt>b</dt></search></dd>'],
        // "Any other end tag" does not close past a special element.
        ['<x><search></x>y', '<x><search>y</search></x>'],
    ])('treats <search> as a special element (GH-1924): %s', (input, expectedBody) => {
        expect(serialize(parse(input))).toBe(`<html><head></head><body>${expectedBody}</body></html>`);
    });

    it('enters the CDATA section state inside an integration point', () => {
        const onParseError = vi.fn();
        const document = parse('<svg><title><![CDATA[x]]></title></svg>', { onParseError });

        const svg = (document.childNodes[0] as Element).childNodes[1].childNodes[0] as Element;
        const title = svg.childNodes[0] as Element;

        expect(title.childNodes).toHaveLength(1);
        expect(title.childNodes[0].nodeName).toBe('#text');
        expect((title.childNodes[0] as TextNode).value).toBe('x');
        expect(onParseError.mock.calls.map(([err]) => err.code)).not.toContain('cdata-in-html-content');

        // The MathML text integration points behave the same.
        const mathDocument = parse('<math><mi><![CDATA[x]]></mi></math>');
        const math = (mathDocument.childNodes[0] as Element).childNodes[1].childNodes[0] as Element;
        const mi = math.childNodes[0] as Element;

        expect(mi.childNodes).toHaveLength(1);
        expect(mi.childNodes[0].nodeName).toBe('#text');
        expect((mi.childNodes[0] as TextNode).value).toBe('x');

        // An HTML element inside foreign content is not an integration point: still a comment.
        const onHtmlParseError = vi.fn();
        const htmlDocument = parse('<svg><foreignObject><div><![CDATA[x]]></div></foreignObject></svg>', {
            onParseError: onHtmlParseError,
        });
        const svg2 = (htmlDocument.childNodes[0] as Element).childNodes[1].childNodes[0] as Element;
        const foreignObject = svg2.childNodes[0] as Element;
        const div = foreignObject.childNodes[0] as Element;

        expect(div.childNodes).toHaveLength(1);
        expect(div.childNodes[0].nodeName).toBe('#comment');
        expect((div.childNodes[0] as CommentNode).data).toBe('[CDATA[x]]');
        expect(onHtmlParseError.mock.calls.map(([err]) => err.code)).toContain('cdata-in-html-content');
    });

    describe('Tree adapters', () => {
        it('should provide element creation context', () => {
            const contexts = new Map<string, ElementCreationContext<DefaultTreeAdapterMap>>();
            let rootContext: ElementCreationContext<DefaultTreeAdapterMap> | undefined;
            const treeAdapter: TreeAdapter<DefaultTreeAdapterMap> = {
                ...treeAdapters.default,
                onElementCreated(element, context) {
                    expect(treeAdapters.default.getParentNode(element)).toBeNull();

                    if (treeAdapters.default.getTagName(element) === 'html') rootContext = context;

                    const id = treeAdapters.default.getAttrList(element).find((attr) => attr.name === 'id')?.value;

                    if (id) contexts.set(id, context);
                },
            };

            const document = parse('<form id="form"><input id="normal"><template><input id="template"></template>', {
                treeAdapter,
            });

            expect(rootContext!.intendedParent).toBe(document);

            const normal = contexts.get('normal')!;

            expect(treeAdapters.default.getTagName(normal.intendedParent as Element)).toBe('form');
            expect(
                treeAdapters.default.getAttrList(normal.formElement!).find((attr) => attr.name === 'id')?.value,
            ).toBe('form');
            expect(normal.isInTemplate).toBe(false);

            const template = contexts.get('template')!;

            expect(template.intendedParent).toHaveProperty('nodeName', '#document-fragment');
            expect(template.formElement).toBe(normal.formElement);
            expect(template.isInTemplate).toBe(true);

            parse('<table><form id="foster-form"><input id="fostered"></table>', { treeAdapter });

            const fostered = contexts.get('fostered')!;

            expect(treeAdapters.default.getTagName(fostered.intendedParent as Element)).toBe('body');
            expect(
                treeAdapters.default.getAttrList(fostered.formElement!).find((attr) => attr.name === 'id')?.value,
            ).toBe('foster-form');
            expect(fostered.isInTemplate).toBe(false);
        });

        it('should support onItemPush and onItemPop', () => {
            const onItemPush = vi.fn<NonNullable<TreeAdapter<DefaultTreeAdapterMap>['onItemPush']>>();
            const onItemPop = vi.fn<NonNullable<TreeAdapter<DefaultTreeAdapterMap>['onItemPop']>>();
            const document = parse('<p><p>', {
                treeAdapter: {
                    ...treeAdapters.default,
                    onItemPush,
                    onItemPop,
                },
            });

            const htmlElement = document.childNodes[0];
            assert.ok(treeAdapters.default.isElementNode(htmlElement));
            const bodyElement = htmlElement.childNodes[1] as Element;
            assert.ok(treeAdapters.default.isElementNode(bodyElement));

            // Expect 5 opened elements; in order: html, head, body, and 2x p
            expect(onItemPush).toHaveBeenCalledTimes(5);
            expect(onItemPush).toHaveBeenNthCalledWith(1, htmlElement);
            expect(onItemPush).toHaveBeenNthCalledWith(3, bodyElement);
            // The last opened element is the second p
            expect(onItemPush).toHaveBeenLastCalledWith(bodyElement.childNodes[1]);
            // The second p isn't closed, plus we never pop body and html. Alas, only 2 pop events (head and p).
            expect(onItemPop).toHaveBeenCalledTimes(2);
            // The last pop event should be the first p.
            expect(onItemPop).toHaveBeenLastCalledWith(bodyElement.childNodes[0], bodyElement);
        });
    });

    describe('noscript fragment context', () => {
        let noscript: Element;

        beforeEach(() => {
            noscript = (parseFragment('<noscript>') as { childNodes: Element[] }).childNodes[0];
        });

        it('parses its content as text when scripting is enabled', () => {
            const fragment = parseFragment(noscript, '<p>a</p>', { scriptingEnabled: true });

            expect(fragment.childNodes.map((child) => child.nodeName)).toEqual(['#text']);
            expect(serialize(fragment)).toBe('&lt;p&gt;a&lt;/p&gt;');
        });

        it('parses its content as markup when scripting is disabled', () => {
            const fragment = parseFragment(noscript, '<p>a</p><b>x</b>', { scriptingEnabled: false });

            expect(fragment.childNodes.map((child) => child.nodeName)).toEqual(['p', 'b']);
            expect(serialize(fragment)).toBe('<p>a</p><b>x</b>');
        });
    });

    describe('rawtext parsing', () => {
        it.each([
            ['iframe'],
            ['noembed'],
            ['noframes'],
            ['noscript'],
            ['script'],
            ['style'],
            ['textarea'],
            ['title'],
            ['xmp'],
        ])('<%s>', (tagName) => {
            const input = `<r><${tagName}><math id="</${tagName}><b>should be outside</b>">`;
            const fragment = parseFragment(input);

            expect(fragment.childNodes).toHaveLength(1);

            const r = fragment.childNodes[0] as Element;

            expect(r.nodeName).toBe('r');
            expect(r.childNodes).toHaveLength(3);
            expect(r.childNodes.map((_) => _.nodeName)).toEqual([tagName, 'b', '#text']);

            const target = r.childNodes[0] as Element;

            expect(target.childNodes).toHaveLength(1);
            expect(target.childNodes[0].nodeName).toBe('#text');
            expect((target.childNodes[0] as TextNode).value).toBe('<math id="');

            const b = r.childNodes[1] as Element;

            expect(b.childNodes).toHaveLength(1);
            expect(b.childNodes[0].nodeName).toBe('#text');
            expect((b.childNodes[0] as TextNode).value).toBe('should be outside');
        });
    });
});

describe('InsertionMode', () => {
    it('should be exported and have stable numeric values', () => {
        assert.strictEqual(InsertionMode.INITIAL, 0);
        assert.strictEqual(InsertionMode.BEFORE_HTML, 1);
        assert.strictEqual(InsertionMode.IN_BODY, 6);
        assert.strictEqual(InsertionMode.AFTER_AFTER_FRAMESET, 22);
    });
});

// Behind 64 open elements, the stack of open elements is indexed, and the adoption agency leaves free slots.
const deepOpen = '<x-p>'.repeat(64);
const deepClose = '</x-p>'.repeat(64);

it.each([
    '<a><b><big><em><strong><div>X</a>Y</div>Z',
    '<b><em><foo><foo><foo><aside></b></em>Y</aside>Z',
    '<u><i><bar><b><center></i></u>x</b>y',
    '<cite><b><cite><i><cite><i><cite><i><div>X</b>TEST',
    '<a href=a>aa<marquee>aa<a href=b>bb</marquee>aa',
    '<a><p><a>x',
    '<li><div><li>x',
    '<dd><div><dt>x',
    '<ul><li><ol></li>x',
    '<p><button></p>x',
    '<h1><div><h2>x</h1>y',
    '<x-a><span></x-a>x',
    '<table><b><tr><td>aaa</td></tr>bbb</table>ccc',
    '<table><tr><td><select><td>x',
    '<svg><g><foo></g>x',
    '<x-a><form><span></form></x-a>x',
])('parses %s behind a deep stack as behind a shallow one', (input) => {
    expect(serialize(parseFragment(deepOpen + input))).toBe(deepOpen + serialize(parseFragment(input)) + deepClose);
});

it.each([0, 64])('closes elements in a fragment context outside HTML, SVG and MathML behind %i elements', (depth) => {
    const context = defaultTreeAdapter.createElement('c', html.NS.XML, []);
    const open = '<y>'.repeat(depth);

    const fragment = parseFragment(context, `${open}<x></x>after`);

    expect(serialize(fragment)).toBe(`${open}<x></x>after${'</y>'.repeat(depth)}`);
});
