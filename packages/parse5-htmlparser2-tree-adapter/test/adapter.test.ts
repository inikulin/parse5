import { describe, expect, it } from 'vitest';
import { html as parse5Html, parseFragment, serialize } from 'parse5';
import type { Element } from 'domhandler';
import { adapter } from '../lib/index.js';

describe('htmlparser2 tree adapter attributes', () => {
    it.each([
        '<svg><a href="#plain" xlink:href="#xlink"></a></svg>',
        '<svg><a xlink:href="#xlink" href="#plain"></a></svg>',
        '<svg><a lang="en" xml:lang="fr"></a></svg>',
    ])('keeps plain and prefixed attributes with the same local name: %s', (html) => {
        const document = parseFragment(html, { treeAdapter: adapter });
        const anchor = (document.children[0] as Element).children[0] as Element;

        expect(anchor.attribs).toMatchObject(
            html.includes('xml:lang') ? { lang: 'en', 'xml:lang': 'fr' } : { href: '#plain', 'xlink:href': '#xlink' },
        );
        // Serializing through the adapter matches the default tree adapter.
        expect(serialize(document, { treeAdapter: adapter })).toBe(serialize(parseFragment(html)));
    });

    it('adopts a prefixed attribute next to a plain one with the same local name', () => {
        const element = adapter.createElement('a', parse5Html.NS.SVG, [{ name: 'href', value: '#plain' }]);
        adapter.adoptAttributes(element, [
            { name: 'href', value: '#xlink', prefix: 'xlink', namespace: 'http://www.w3.org/1999/xlink' },
            { name: 'href', value: '#other' },
        ]);

        expect(element.attribs).toMatchObject({ href: '#plain', 'xlink:href': '#xlink' });
        expect(adapter.getAttrList(element)).toEqual([
            { name: 'href', value: '#plain', namespace: undefined, prefix: undefined },
            { name: 'href', value: '#xlink', namespace: 'http://www.w3.org/1999/xlink', prefix: 'xlink' },
        ]);
    });
});
