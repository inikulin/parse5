import { it, assert, describe } from 'vitest';
import { finished } from 'node:stream/promises';
import { ParserStream } from '../lib/index.js';
import { generateParsingTests } from 'parse5-test-utils/utils/generate-parsing-tests.js';
import { parseChunked } from './utils/parse-chunked.js';
import { serialize, type DefaultTreeAdapterTypes } from 'parse5';

type Element = DefaultTreeAdapterTypes.Element;

generateParsingTests(
    'ParserStream',
    'ParserStream',
    {
        expectErrors: [
            //TODO(GH-448): Foreign content behaviour was updated in the HTML spec.
            //The old test suite still tests the old behaviour.
            '0.foreign-fragment',
            '1.foreign-fragment',
            '38.foreign-fragment',
            '40.foreign-fragment',
            '47.foreign-fragment',
            '48.foreign-fragment',
        ],
    },
    (test, opts) => parseChunked(test, opts),
);

describe('ParserStream', () => {
    it('Fix empty stream parsing with ParserStream (GH-196)', async () => {
        const parser = new ParserStream();

        parser.end();

        await finished(parser);

        assert.ok(parser.document.childNodes.length > 0);
    });

    it('returns the stream from end(), like other writable streams', async () => {
        const parser = new ParserStream();

        assert.strictEqual(parser.end('<p>'), parser);

        await finished(parser);
    });

    it('Should not accept binary input (GH-269)', () => {
        const stream = new ParserStream();
        const buf = Buffer.from('test');

        assert.throws(() => stream.write(buf), TypeError);
    });

    it('finishes parsing when end() is given only a callback', async () => {
        const parser = new ParserStream();

        parser.write('<p>hello');

        const html = await new Promise<string>((resolve) => {
            parser.end(() => resolve(serialize(parser.document)));
        });

        assert.strictEqual(html, '<html><head></head><body><p>hello</p></body></html>');
    });

    it('finishes parsing once when writes are queued', async () => {
        const parser = new ParserStream();
        const { tokenizer } = parser.parser;
        const write = tokenizer.write.bind(tokenizer);
        let lastChunks = 0;

        tokenizer.write = (chunk, isLastChunk, writeCallback): void => {
            lastChunks += Number(isLastChunk);
            write(chunk, isLastChunk, writeCallback);
        };

        parser.on('script', (_element, _documentWrite, resume) => setTimeout(resume, 0));
        parser.write('<script></script><p>a');
        parser.write('b');
        parser.end();
        await finished(parser);

        assert.strictEqual(lastChunks, 1);
    });

    it.each([
        ['nothing queued', false],
        ['a queued write', true],
    ])('includes text a subclass flushes in _final() with end(callback) and %s', async (_name, corked) => {
        class WithFooter extends ParserStream {
            override _final(callback: () => void): void {
                super._write('tail', 'utf8', callback);
            }
        }

        const parser = new WithFooter();
        if (corked) parser.cork();
        parser.write('<p>body');
        await new Promise<void>((resolve, reject) => {
            parser.end((error?: Error | null) => (error ? reject(error) : resolve()));
        });
        assert.strictEqual(serialize(parser.document), '<html><head></head><body><p>bodytail</p></body></html>');
    });

    it('throws exceptions from onParseError out of end(callback)', () => {
        const parser = new ParserStream({
            onParseError(error): void {
                if (error.code === 'eof-in-tag') {
                    throw new Error(error.code);
                }
            },
        });

        parser.write('<p');

        assert.throws(() => {
            parser.end(() => null);
        }, 'eof-in-tag');
    });

    it('finishes parsing for a subclass that shortens a chunk in _write()', async () => {
        class Subclass extends ParserStream {
            override _write(chunk: string, encoding: string, callback: () => void): void {
                super._write(chunk.replaceAll('\r\n', '\n'), encoding, callback);
            }
        }

        const parser = new Subclass();

        parser.end('<p>a\r\nb');
        await finished(parser);

        assert.strictEqual(serialize(parser.document), '<html><head></head><body><p>a\nb</p></body></html>');
    });

    it.each([
        ['merges <html> attributes against the names a script left', 0, '<html a=3 c=3>', 'c=1 b=2 a=3'],
        // Pins the default adapter's documented limit: a name a script gives an entry is missed, so it is appended again.
        ['appends a name a script gave an <html> attribute again', 1, '<html c=3>', 'a=1 c=2 c=3'],
    ])('%s', async (_name, renamed, tail, expected) => {
        const parser = new ParserStream();

        parser.on('script', (_scriptElement, _documentWrite, resume) => {
            (parser.document.childNodes[0] as Element).attrs[renamed].name = 'c';
            resume();
        });
        parser.end(`<html a=1><html b=2><script></script>${tail}`);

        await finished(parser);

        const { attrs } = parser.document.childNodes[0] as Element;
        assert.strictEqual(attrs.map(({ name, value }) => `${name}=${value}`).join(' '), expected);
    });
});
