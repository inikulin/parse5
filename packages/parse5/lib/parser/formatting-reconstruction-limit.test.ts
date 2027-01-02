import { it, expect } from 'vitest';
import { parse, Parser, serialize } from 'parse5';
import { countingAdapter, generateTestsForEachTreeAdapter } from 'parse5-test-utils/utils/common.js';

// The parser's starting allowance for copies of formatting elements and their attributes.
const allowance = 10_000;
const n = 512;
// Formatting elements with different attributes, so that all of them stay in the list of active formatting elements.
function unclosed(count: number): string {
    return Array.from({ length: count }, (_, i) => `<b ${i.toString(36)}>`).join('');
}
const formatting = unclosed(n);
const manyAttributes = Array.from({ length: 4 * n }, (_, i) => `a${i.toString(36)}`).join(' ');
const shortAttributes = Array.from({ length: 26 }, (_, i) => (i + 10).toString(36)).join(' ');

const cases: [string, string][] = [
    ['paragraphs', `<p>${formatting}${'<p>x'.repeat(n)}`],
    ['foster parenting', `<table>${formatting}${'x<tr>'.repeat(n)}`],
    ['nobr', `<p>${formatting}${'<p><nobr>x'.repeat(n)}`],
    ['a', `<p>${formatting}${'<p><a>x'.repeat(n)}`],
    ['SVG/MathML', `<p>${formatting}${'<p><svg></svg><math></math>'.repeat(n)}`],
    ['table cell', `<table><td><p>${formatting}${'<p>x'.repeat(n)}</table>`],
    ['one element with many attributes', `<p><b ${manyAttributes}>${'<p>x'.repeat(4 * n)}`],
    ['short tags and attributes', `<p>${unclosed(15)}${`<p ${shortAttributes}>x${'<p>x'.repeat(8)}`.repeat(n)}`],
    [
        'adoption agency, formatting element with many attributes',
        `<i><u><s><b ${manyAttributes}>${'<ul><ul><ul><ul><ul><ul><ul><ul></b>'.repeat(n / 2)}`,
    ],
    [
        'adoption agency, inner element with many attributes',
        `${formatting}<i ${manyAttributes}><ul>${'</b>'.repeat(n)}`,
    ],
];

// The parser's starting allowance for code units of names and values of copied attributes.
const textAllowance = 2 ** 21;
const long = 'x'.repeat(2 ** 16);

// One long attribute value or name, so that a few copies hold much text.
const longAttributeCases: [string, string][] = Object.entries({ value: `a="${long}"`, name: long }).flatMap(
    ([kind, attribute]) => [
        [`reconstruction, ${kind}`, `<p><b ${attribute}>${'<p>x'.repeat(256)}`],
        [
            `adoption agency, formatting element, ${kind}`,
            `<i><u><s><b ${attribute}>${'<ul><ul><ul><ul><ul><ul><ul><ul></b>'.repeat(64)}`,
        ],
        [`adoption agency, inner element, ${kind}`, `${formatting}<i ${attribute}><ul>${'</b>'.repeat(n)}`],
    ],
);

// Old hand-written pages leave formatting elements unclosed. These kinds, at sizes a person would write, keep their
// formatting; with more unclosed elements, more entries or shorter blocks, they reach the limit.
const nineUnclosed = '<b><i><u><font size="1"><font size="2"><big><small><tt><em>';
const sixteenUnclosed = `<font face="Arial" size="2" color="#333333">${nineUnclosed}<strong><font color="red"><s><strike><code><font face="Courier">`;
const entries = Array.from({ length: 60 }, (_, i) => `#${i.toString(16).padStart(6, '0')}`);
const links = Array.from({ length: 1000 }, (_, i) => `<li><a href="page${i}.html">Chapter ${i}</a>\n`).join('');

generateTestsForEachTreeAdapter('copies of formatting elements', (adapter) => {
    it.each(cases)('creates elements and attributes linear in the input: %s', (_name, html) => {
        const { treeAdapter, count } = countingAdapter(adapter);

        parse(html, { treeAdapter });

        // Without a limit, these documents create elements and attributes with the square of their length.
        expect(count()).toBeLessThan(2 * html.length + allowance);
    });

    it.each(longAttributeCases)('copies attribute text linear in the input: %s', (_name, html) => {
        const { treeAdapter, text } = countingAdapter(adapter);

        parse(html, { treeAdapter });

        // Without a limit on their length, these documents copy attribute text with the square of their length.
        expect(text()).toBeLessThan(9 * html.length + textAllowance);
    });

    it('retains moved content when the outer formatting copy does not fit', () => {
        const parser = new Parser({ treeAdapter: adapter });

        parser.tokenizer.write('<b title="label"><i><p>one', false);
        parser.formattingCopyBudget = -Infinity;
        parser.tokenizer.write('</b>', false);

        expect(parser.activeFormattingElements.bookmark).toBeNull();
        expect(parser.activeFormattingElements.getElementEntryInScopeWithTagName('b')).toBeNull();

        parser.tokenizer.write('two</p>three', true);

        expect(serialize(parser.document, { treeAdapter: adapter })).toContain('<i></i></b><p>onetwo</p>three');
    });

    it('refills the attribute text allowance from the input read', () => {
        const parser = new Parser({ treeAdapter: adapter });

        parser.formattingCopyTextBudget = 0;
        parser.tokenizer.write('<p><b title="one">first</p><p>second</p>', true);

        expect(serialize(parser.document, { treeAdapter: adapter })).toContain('<p><b title="one">second</b></p>');
    });

    it('keeps reopening the elements of ordinary documents', () => {
        const html = `<p><font face=serif color=red><b><i>x${'<p>x'.repeat(4 * n)}`;
        const document = parse(html, { treeAdapter: adapter });

        expect(serialize(document, { treeAdapter: adapter })).toContain(
            '<p><font face="serif" color="red"><b><i>x</i></b></font></p></body>',
        );
    });

    it('keeps the formatting of old pages', () => {
        const style = `style="${'color: red; '.repeat(25)}"`;
        const pages = [
            `<p>${nineUnclosed.replaceAll('>', ` ${style}>`)}x${'<p>x'.repeat(500)}`,
            entries.map((color) => `<p><font color=${color} ${style}>name<p>entry`).join(''),
            `<ul><li>${sixteenUnclosed}\n${links}`,
        ];

        for (const html of pages) {
            const unlimited = new Parser({ treeAdapter: adapter });

            unlimited.formattingCopyBudget = Infinity;
            unlimited.formattingCopyTextBudget = Infinity;
            unlimited.tokenizer.write(html, true);

            expect(serialize(parse(html, { treeAdapter: adapter }), { treeAdapter: adapter })).toBe(
                serialize(unlimited.document, { treeAdapter: adapter }),
            );
        }
    });
});

it('stops reopening elements past the limit', () => {
    const html = `<p>${formatting}${'<p>x'.repeat(n)}`;
    const body = serialize(parse(html));

    // The first paragraphs reopen every element, the last ones none.
    expect(body).toContain(`</p><p><b 0="">`);
    expect(body).toMatch(/<p>x<\/p><\/body>/);
});

it('reopens elements again after the limit', () => {
    const html = `<p><b ${manyAttributes}>${'<p>x'.repeat(4 * n)}</b><p><i>x<p>y`;

    // A copy that does not fit empties the budget instead of overdrawing it.
    expect(serialize(parse(html))).toContain('<p><i>y</i></p></body>');
});
