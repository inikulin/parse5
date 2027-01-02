import { it, assert } from 'vitest';
import { Tokenizer, TokenizerMode, type TokenHandler } from './index.js';
import type { Location, EOFToken, CharacterToken, DoctypeToken, TagToken, CommentToken } from '../common/token.js';
import { getSubstringByLineCol, normalizeNewLine } from 'parse5-test-utils/utils/common.js';

/** Receives events and immediately compares them against the expected values. */
class LocationInfoHandler implements TokenHandler {
    public sawEof = false;
    /** All HTML chunks concatenated. */
    private readonly html: string;
    /** The index of the last html chunk. */
    private idx = 0;
    /** All of the lines in the input. */
    private readonly lines: string[];

    constructor(private readonly htmlChunks: string[]) {
        this.html = htmlChunks.join('');
        this.lines = this.html.split(/\r?\n/g);
    }

    private validateLocation(location: Location | null): void {
        assert.ok(location);

        //Offsets
        const actual = this.html.substring(location.startOffset, location.endOffset);
        const chunk = this.htmlChunks[this.idx];

        assert.strictEqual(actual, chunk);

        //Line/col
        const line = getSubstringByLineCol(this.lines, location);
        const expected = normalizeNewLine(chunk);

        assert.strictEqual(line, expected);

        this.idx += 1;
    }

    onComment({ location }: CommentToken): void {
        this.validateLocation(location);
    }
    onDoctype({ location }: DoctypeToken): void {
        this.validateLocation(location);
    }
    onStartTag({ location }: TagToken): void {
        this.validateLocation(location);
    }
    onEndTag({ location }: TagToken): void {
        this.validateLocation(location);
    }
    onCharacter({ location }: CharacterToken): void {
        this.validateLocation(location);
    }
    onNullCharacter({ location }: CharacterToken): void {
        this.validateLocation(location);
    }
    onWhitespaceCharacter({ location }: CharacterToken): void {
        this.validateLocation(location);
    }
    onEof({ location }: EOFToken): void {
        assert.ok(location);
        assert.strictEqual(location.endOffset, location.startOffset);
        assert.strictEqual(location.endOffset, this.html.length);

        assert.strictEqual(this.idx, this.htmlChunks.length);

        this.sawEof = true;
    }
}

it('Location Info (Tokenizer)', () => {
    const testCases = [
        {
            initialMode: TokenizerMode.DATA,
            lastStartTagName: '',
            htmlChunks: [
                '\r\n',
                '<!DOCTYPE html>',
                '\n',
                '<!-- Test -->',
                '\n',
                '<head>',
                '\n   ',
                '<meta charset="utf-8">',
                '<title>',
                '   ',
                'node.js',
                '\u0000',
                '</title>',
                '\n',
                '</head>',
                '\n',
                '<body id="front">',
                '\n',
                '<div id="intro">',
                '\n   ',
                '<p\n>',
                '\n       ',
                'Node.js',
                ' ',
                'is',
                ' ',
                'a',
                '\n       ',
                'platform',
                ' ',
                'built',
                ' ',
                'on',
                '\n       ',
                '<a href="http://code.google.com/p/v8/">',
                '\n       ',
                "Chrome's",
                ' ',
                'JavaScript',
                ' ',
                'runtime',
                '\n       ',
                '</a>',
                '\n',
                '</div>',
                '</body>',
            ],
        },
        {
            initialMode: TokenizerMode.RCDATA,
            lastStartTagName: 'title',
            htmlChunks: ['<div>Test', ' \n   ', 'hey', ' ', 'ya!', '</title>', '<!--Yo-->'],
        },
        {
            initialMode: TokenizerMode.RAWTEXT,
            lastStartTagName: 'style',
            htmlChunks: ['.header{', ' \n   ', 'color:red;', '\n', '}', '</style>', 'Some', ' ', 'text'],
        },
        {
            initialMode: TokenizerMode.SCRIPT_DATA,
            lastStartTagName: 'script',
            htmlChunks: ['var', ' ', 'a=c', ' ', '-', ' ', 'd;', '\n', 'a<--d;', '</script>', '<div>'],
        },
        {
            initialMode: TokenizerMode.PLAINTEXT,
            lastStartTagName: 'plaintext',
            htmlChunks: ['Text', ' \n', 'Test</plaintext><div>'],
        },
        {
            initialMode: TokenizerMode.DATA,
            lastStartTagName: '',
            htmlChunks: [
                '\n',
                '<!-- regular comment -->',
                '<! bogus comment >',
                '<? another bogus comment >',
                '</!yet another bogus comment>',
                '<![CDATA[ cdata as a bogus comment >',
            ],
        },
        {
            initialMode: TokenizerMode.DATA,
            lastStartTagName: '',
            inForeignNode: true,
            htmlChunks: ['<a>', '<![CDATA[ ', 'CDATA', ' ]]>', '<test>', ' <![CDATA[ ]]>\n'],
        },
        {
            initialMode: TokenizerMode.DATA,
            lastStartTagName: '',
            // A chunk ends inside a character reference, and the next chunk starts with a newline.
            htmlChunks: ['&amp', '\n', '<a>', '&#65', '\r\n', '<b>', '&no', '\n', '<c>'],
        },
        {
            initialMode: TokenizerMode.DATA,
            lastStartTagName: '',
            // A character reference starts a character token of another type than the preceding one.
            htmlChunks: [
                '\u0000',
                '&#65;',
                '\n',
                '&lt;b&gt;',
                '&#32;',
                'a',
                '\u0000',
                '&not',
                '\t',
                '&amp;',
                ' ',
                '&NotEqualTilde;',
                '<d>',
            ],
        },
    ];

    for (const testCase of testCases) {
        const { htmlChunks } = testCase;
        const handler = new LocationInfoHandler(htmlChunks);
        const tokenizer = new Tokenizer({ sourceCodeLocationInfo: true }, handler);

        // NOTE: set small waterline for testing purposes
        tokenizer.preprocessor.bufferWaterline = 8;
        tokenizer.state = testCase.initialMode;
        tokenizer.lastStartTagName = testCase.lastStartTagName;
        tokenizer.inForeignNode = Boolean(testCase.inForeignNode);

        for (let i = 0; i < htmlChunks.length; i++) {
            tokenizer.write(htmlChunks[i], i === htmlChunks.length - 1);
        }

        assert.ok(handler.sawEof);
        assert.ok(!tokenizer.active);
    }
});

function noop(): void {
    // Noop
}

it('Location Info (Tokenizer) - text before a tag that is dropped at EOF', () => {
    const testCases = [
        { initialMode: TokenizerMode.DATA, lastStartTagName: '', html: 'text<a href="foo', textEnd: 4 },
        { initialMode: TokenizerMode.RCDATA, lastStartTagName: 'title', html: 'text</title foo', textEnd: 4 },
        // Not an end tag, as it doesn't match the last start tag.
        { initialMode: TokenizerMode.RCDATA, lastStartTagName: 'title', html: 'text</titles', textEnd: 12 },
    ];

    for (const { initialMode, lastStartTagName, html, textEnd } of testCases) {
        const endOffsets: (number | undefined)[] = [];
        const tokenizer = new Tokenizer(
            { sourceCodeLocationInfo: true },
            {
                onComment: noop,
                onDoctype: noop,
                onStartTag: noop,
                onEndTag: noop,
                onEof: noop,
                onCharacter({ location }): void {
                    endOffsets.push(location?.endOffset);
                },
                onNullCharacter: noop,
                onWhitespaceCharacter: noop,
            },
        );

        tokenizer.state = initialMode;
        tokenizer.lastStartTagName = lastStartTagName;
        tokenizer.write(html, true);

        assert.deepStrictEqual(endOffsets, [textEnd]);
    }
});

it('Location Info (Tokenizer) - comment and doctype that are ended by EOF', () => {
    for (const html of ['<!-- comment', '<!-- comment\n', '<!bogus comment', '<!DOCTYPE html', '<!DOCTYPE html\n']) {
        const locations: (Location | null)[] = [];
        function onToken({ location }: { location: Location | null }): void {
            locations.push(location);
        }
        const tokenizer = new Tokenizer(
            { sourceCodeLocationInfo: true },
            {
                onComment: onToken,
                onDoctype: onToken,
                onStartTag: noop,
                onEndTag: noop,
                onEof: onToken,
                onCharacter: noop,
                onNullCharacter: noop,
                onWhitespaceCharacter: noop,
            },
        );

        tokenizer.write(html, true);

        const [token, eof] = locations;

        assert.strictEqual(locations.length, 2);
        assert.strictEqual(token?.endOffset, html.length);
        assert.strictEqual(token?.endLine, eof?.startLine);
        assert.strictEqual(token?.endCol, eof?.startCol);
    }
});
