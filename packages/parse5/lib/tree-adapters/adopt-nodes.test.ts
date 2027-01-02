import { it, expect, vi } from 'vitest';
import { Parser, html, type TreeAdapter, type TreeAdapterTypeMap } from 'parse5';
import { treeAdapters } from 'parse5-test-utils/utils/common.js';

const adapters = Object.entries(treeAdapters) as unknown as [string, TreeAdapter][];
const n = 512;

function isIndex(property: string | symbol): boolean {
    return typeof property === 'string' && /^\d+$/.test(property);
}

/** Counts the index reads and writes on a node's array of children, whose name differs between the adapters. */
function countIndexAccess(parent: TreeAdapterTypeMap['parentNode'], counts: { reads: number; writes: number }): void {
    const node = parent as Record<string, unknown[]>;
    const key = 'childNodes' in node ? 'childNodes' : 'children';

    node[key] = new Proxy(node[key], {
        get(target, property, receiver): unknown {
            if (isIndex(property)) counts.reads++;

            return Reflect.get(target, property, receiver);
        },
        set(target, property, value): boolean {
            if (isIndex(property)) counts.writes++;

            return Reflect.set(target, property, value);
        },
    });
}

it.each(adapters)('detaches the last child and any other child (%s)', (_name, treeAdapter) => {
    const parent = treeAdapter.createElement('div', html.NS.HTML, []);
    const children = ['a', 'b', 'c'].map((tagName) => treeAdapter.createElement(tagName, html.NS.HTML, []));

    for (const child of children) treeAdapter.appendChild(parent, child);

    treeAdapter.detachNode(children[2]);

    expect(treeAdapter.getChildNodes(parent)).toEqual([children[0], children[1]]);

    treeAdapter.detachNode(children[0]);

    expect(treeAdapter.getChildNodes(parent)).toEqual([children[1]]);
    expect(children.map((child) => treeAdapter.getParentNode(child))).toEqual([null, parent, null]);

    const remaining: unknown = children[1];

    if (typeof remaining === 'object' && remaining !== null && 'prev' in remaining && 'next' in remaining) {
        // oxlint-disable-next-line vitest/no-conditional-expect -- Only the htmlparser2 adapter has sibling pointers.
        expect([remaining.prev, remaining.next]).toEqual([null, null]);
    }
});

it.each(adapters)('moves a fragment out of its root without shifting the children (%s)', (_name, treeAdapter) => {
    const counts = { reads: 0, writes: 0 };
    const parser = Parser.getFragmentParser(null, { treeAdapter });

    parser.tokenizer.write('<a></a><b></b>'.repeat(n / 2), true);
    countIndexAccess(treeAdapter.getFirstChild(parser.document), counts);
    const fragment = parser.getFragment();
    const children = treeAdapter.getChildNodes(fragment);

    // One copy, one last-child check and one removal per child; a search from the front would read n²/2 entries.
    expect(children).toHaveLength(n);
    expect(children.slice(0, 2).map((child) => treeAdapter.getTagName(child))).toEqual(['a', 'b']);
    expect(counts.reads).toBeLessThan(8 * n);
    expect(counts.writes).toBe(0);
});

it.each(adapters)("moves the furthest block's children without shifting them (%s)", (_name, treeAdapter) => {
    const counts = { reads: 0, writes: 0 };
    const parser = new Parser({ treeAdapter });

    parser.tokenizer.write(`<a><div>${'<span></span>'.repeat(n)}`, false);

    const body = treeAdapter.getChildNodes(treeAdapter.getChildNodes(parser.document)[0])[1];
    const anchor = treeAdapter.getChildNodes(body)[0];
    const div = treeAdapter.getChildNodes(anchor)[0];

    countIndexAccess(div, counts);
    parser.tokenizer.write('</a>', true);

    const newAnchor = treeAdapter.getChildNodes(div)[0];

    // Closing <a> moves the spans from the div into the new <a> and appends that <a> to the div.
    expect(treeAdapter.getChildNodes(newAnchor)).toHaveLength(n);
    expect(counts.reads).toBeLessThan(8 * n);
    expect(counts.writes).toBe(1);
});

const customAdapters: [
    string,
    TreeAdapter,
    (base: TreeAdapter, events: string[], isAdopting: () => boolean) => TreeAdapter,
    string[],
][] = [
    [
        'default copy',
        treeAdapters.default as unknown as TreeAdapter,
        (base, events, isAdopting) => ({
            ...base,
            getChildNodes(node) {
                if (isAdopting()) events.push('getChildNodes');

                return base.getChildNodes(node);
            },
            detachNode(node) {
                if (isAdopting()) events.push(`detach:${base.getTagName(node)}`);

                base.detachNode(node);
            },
            appendChild(parentNode, newNode) {
                if (isAdopting()) events.push(`append:${base.getTagName(newNode)}`);

                base.appendChild(parentNode, newNode);
            },
        }),
        ['detach:a', 'append:a', 'detach:b', 'append:b'],
    ],
    ['htmlparser2 spread copy', treeAdapters.htmlparser2 as unknown as TreeAdapter, (base) => ({ ...base }), []],
];

it.each(customAdapters)(
    'moves children forward and preserves overrides (%s)',
    (_name, base, createAdapter, expectedEvents) => {
        const events: string[] = [];
        const counts = { reads: 0, writes: 0 };
        let isAdopting = false;

        const treeAdapter = createAdapter(base, events, () => isAdopting);
        const parser = Parser.getFragmentParser(null, { treeAdapter });

        parser.tokenizer.write('<a></a><b></b>', true);
        const donor = base.getFirstChild(parser.document);
        countIndexAccess(donor, counts);
        isAdopting = true;
        const fragment = parser.getFragment();
        isAdopting = false;

        expect(events).toEqual(expectedEvents);
        // Forward detachment splices from index 0 and shifts the remaining child; reverse detachment does 0 writes.
        expect(counts.writes).toBe(1);
        expect(base.getChildNodes(fragment).map((child) => base.getTagName(child))).toEqual(['a', 'b']);
    },
);

it.each(adapters)('reads no symbol from an adapter (%s)', (_name, base) => {
    const treeAdapter = new Proxy(base, {
        get(target, property): unknown {
            if (typeof property === 'symbol') throw new TypeError(`Unexpected read of ${String(property)}`);

            return Reflect.get(target, property);
        },
    });
    const parser = Parser.getFragmentParser(null, { treeAdapter });

    parser.tokenizer.write('<a></a><b></b>', true);

    expect(base.getChildNodes(parser.getFragment()).map((child) => base.getTagName(child))).toEqual(['a', 'b']);
});

it('moves a fragment without shifting for another copy of defaultTreeAdapter', async () => {
    vi.resetModules();
    const otherParse5 = await import('parse5');
    const otherDefault = otherParse5.defaultTreeAdapter as unknown as TreeAdapter;

    expect(otherDefault).not.toBe(treeAdapters.default);

    for (const [ParserClass, treeAdapter] of [
        [Parser, otherDefault],
        [otherParse5.Parser, treeAdapters.default as unknown as TreeAdapter],
    ] as const) {
        const counts = { reads: 0, writes: 0 };
        const parser = ParserClass.getFragmentParser(null, { treeAdapter });

        parser.tokenizer.write('<a></a><b></b>'.repeat(n / 2), true);
        countIndexAccess(treeAdapter.getFirstChild(parser.document), counts);
        const fragment = parser.getFragment();

        expect(treeAdapter.getChildNodes(fragment)).toHaveLength(n);
        expect(counts.reads).toBeLessThan(8 * n);
        expect(counts.writes).toBe(0);
    }

    const spreadCounts = { reads: 0, writes: 0 };
    const spreadParser = Parser.getFragmentParser(null, { treeAdapter: { ...otherDefault } });

    spreadParser.tokenizer.write('<a></a><b></b>', true);
    countIndexAccess(otherDefault.getFirstChild(spreadParser.document), spreadCounts);
    const spreadFragment = spreadParser.getFragment();

    // A spread copy of another copy's default adapter takes forward adoption (1 front-splice shift).
    expect(spreadCounts.writes).toBe(1);
    expect(otherDefault.getChildNodes(spreadFragment).map((child) => otherDefault.getTagName(child))).toEqual([
        'a',
        'b',
    ]);
});
