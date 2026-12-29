import { it, assert, describe } from 'vitest';
import { finished } from 'node:stream/promises';
import { outdent } from 'outdent';
import { RewritingStream } from '../lib/index.js';
import { loadSAXParserTestData } from 'parse5-test-utils/utils/load-sax-parser-test-data.js';
import { getStringDiffMsg, writeChunkedToStream, WritableStreamStub } from 'parse5-test-utils/utils/common.js';

const srcHtml = outdent`
  <!DOCTYPE html "">
  <html>
      <!-- comment1 -->
      <head /// 123>
      </head>
      <!-- comment2 -->
      <body =123>
          <div>Hey ya</div>
      </body>
  </html>
`;

const LONG_TEXT = 'a'.repeat((1 << 16) + 1);
const LONG_TEXT_WITH_COMMENT = `${'a'.repeat((1 << 16) - 5)}<!-- comment -->`;

function createRewriterTest({
    src,
    expected,
    assignTokenHandlers = (): void => {
        /* Ignore */
    },
}: {
    src: string;
    expected: string;
    assignTokenHandlers?: (rewriter: RewritingStream) => void;
}) {
    return async (): Promise<void> => {
        const rewriter = new RewritingStream();
        const writable = new WritableStreamStub();

        rewriter.pipe(writable);

        assignTokenHandlers(rewriter);
        writeChunkedToStream(src, rewriter);

        await finished(writable);

        assert.ok(writable.writtenData === expected, getStringDiffMsg(writable.writtenData, expected));
    };
}

describe('RewritingStream', () => {
    // Raw data tests
    for (const [idx, data] of loadSAXParserTestData().entries()) {
        // NOTE: if we don't have any event handlers assigned, stream should use raw
        // data for the serialization, so serialized content should identical to the original.
        it(
            `Raw token serialization - ${idx + 1}.${data.name}`,
            createRewriterTest({
                src: data.src,
                expected: data.src,
            }),
        );
    }

    it(
        'rewrite start tags',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">
              <html>
                  <!-- comment1 -->
                  <body 123="">
                  </head>
                  <!-- comment2 -->
                  <head =123="">
                      <div>Hey ya</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('startTag', (token) => {
                    if (token.tagName === 'head') {
                        token.tagName = 'body';
                    } else if (token.tagName === 'body') {
                        token.tagName = 'head';
                    }

                    rewriter.emitStartTag(token);
                });
            },
        }),
    );

    it(
        'rewrite end tags',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">
              <html>
                  <!-- comment1 -->
                  <head /// 123>
                  </rewritten>
                  <!-- comment2 -->
                  <body =123>
                      <div>Hey ya</rewritten>
                  </rewritten>
              </rewritten>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('endTag', (token) => {
                    token.tagName = 'rewritten';

                    rewriter.emitEndTag(token);
                });
            },
        }),
    );

    it(
        'rewrite text',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">
              <html>
                  <!-- comment1 -->
                  <head /// 123>
                  </head>
                  <!-- comment2 -->
                  <body =123>
                      <div>42</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('text', (token) => {
                    if (token.text.trim().length > 0) {
                        token.text = '42';
                    }

                    rewriter.emitText(token);
                });
            },
        }),
    );

    it(
        'rewrite comment',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">
              <html>
                  <!--42-->
                  <head /// 123>
                  </head>
                  <!--42-->
                  <body =123>
                      <div>Hey ya</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('comment', (token) => {
                    token.text = '42';

                    rewriter.emitComment(token);
                });
            },
        }),
    );

    it(
        'rewrite doctype',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html PUBLIC "42" "hey">
              <html>
                  <!-- comment1 -->
                  <head /// 123>
                  </head>
                  <!-- comment2 -->
                  <body =123>
                      <div>Hey ya</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('doctype', (token) => {
                    token.publicId = '42';
                    token.systemId = 'hey';

                    rewriter.emitDoctype(token);
                });
            },
        }),
    );

    it(
        'rewrite doctype (no public id)',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html SYSTEM "hey">
              <html>
                  <!-- comment1 -->
                  <head /// 123>
                  </head>
                  <!-- comment2 -->
                  <body =123>
                      <div>Hey ya</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('doctype', (token) => {
                    token.publicId = null;
                    token.systemId = 'hey';

                    rewriter.emitDoctype(token);
                });
            },
        }),
    );

    it(
        'emit multiple',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">
              <wrap><html></wrap>
                  <!-- comment1 -->
                  <wrap><head 123=""/></wrap>
                  </head>
                  <!-- comment2 -->
                  <wrap><body =123=""></wrap>
                      <wrap><div></wrap>Hey ya</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('startTag', (token) => {
                    rewriter.emitRaw('<wrap>');

                    if (token.tagName === 'head') {
                        token.selfClosing = true;
                    }

                    rewriter.emitStartTag(token);
                    rewriter.emitRaw('</wrap>');
                });
            },
        }),
    );

    it(
        'rewrite raw',
        createRewriterTest({
            src: srcHtml,
            expected: outdent`
              <!DOCTYPE html "">42
              <html>42
                  <!-- comment1 -->42
                  <head /// 123>42
                  </head>42
                  <!-- comment2 -->42
                  <body =123>42
                      <div>42Hey ya</div>42
                  </body>42
              </html>42
            `,
            assignTokenHandlers: (rewriter) => {
                function rewriteRaw(_: unknown, raw: string): void {
                    rewriter.emitRaw(`${raw}42`);
                }

                rewriter
                    .on('doctype', rewriteRaw)
                    .on('startTag', rewriteRaw)
                    .on('endTag', rewriteRaw)
                    .on('comment', rewriteRaw);
            },
        }),
    );

    it(
        'Should escape entities in attributes and text',
        createRewriterTest({
            src: outdent`
              <!DOCTYPE html "">
              <html>
                  <head foo='bar"baz"'>
                  </head>
                  <body>
                      <div>foo&amp;bar</div>
                  </body>
              </html>
            `,
            expected: outdent`
              <!DOCTYPE html "">
              <html>
                  <head foo="bar&quot;baz&quot;">
                  </head>
                  <body>
                      <div>foo&amp;bar</div>
                  </body>
              </html>
            `,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('startTag', (token) => rewriter.emitStartTag(token));
                rewriter.on('text', (token) => rewriter.emitText(token));
            },
        }),
    );

    it(
        'Should escape < and > in attributes',
        createRewriterTest({
            src: `<p title='"</noscript><img src=x onerror=alert(1)>'>`,
            expected: '<p title="&quot;&lt;/noscript&gt;&lt;img src=x onerror=alert(1)&gt;">',
            assignTokenHandlers: (rewriter) => {
                rewriter.on('startTag', (token) => rewriter.emitStartTag(token));
            },
        }),
    );

    it(
        'Should keep the prefix of adjusted foreign attributes',
        createRewriterTest({
            src: '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="#x" xml:lang="en"></a></svg>',
            expected:
                '<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><a xlink:href="#x" xml:lang="en"></a></svg>',
            assignTokenHandlers: (rewriter) => {
                rewriter.on('startTag', (token) => rewriter.emitStartTag(token));
            },
        }),
    );

    it('Last text chunk must be flushed (GH-271)', async () => {
        const parser = new RewritingStream();
        let foundText = false;

        parser.on('text', ({ text }) => {
            foundText = true;
            assert.strictEqual(text, 'text');
        });

        parser.write('text');
        parser.end();

        await finished(parser);

        assert.ok(foundText);
    });

    it('Should not accept binary input (GH-269)', () => {
        const stream = new RewritingStream();
        const buf = Buffer.from('test');

        assert.throws(() => stream.write(buf), TypeError);
    });

    it(
        'Should pass long text correctly (GH-292)',
        createRewriterTest({
            src: LONG_TEXT,
            expected: LONG_TEXT,
        }),
    );

    it(
        'Should emit comment after text correctly',
        createRewriterTest({
            src: LONG_TEXT_WITH_COMMENT,
            expected: LONG_TEXT_WITH_COMMENT,
        }),
    );

    it(
        'Should emit text in script without escaping (GH-339)',
        createRewriterTest({
            src: '<script></script>',
            expected: '<script>foo && bar</script>',
            assignTokenHandlers: (rewriter) => {
                // On a script tag, emit the text without escaping
                rewriter.on('startTag', (token) => {
                    rewriter.emitStartTag(token);
                    if (token.tagName === 'script') {
                        rewriter.emitText({ text: 'foo && bar' });
                    }
                });
            },
        }),
    );

    it.each([
        '<div><script>a<b&&c</script>&lt;img src=x onerror=alert(1)&gt;</div>',
        '<style></style>&lt;img src=x onerror=alert(1)&gt;',
        '<p>&lt;img src=x onerror=alert(1)&gt;<script src="/app.js"></script></p>',
        '<svg><style>&lt;img src=x onerror=alert(1)&gt;</svg>',
    ])('emits only the text of raw text elements without escaping: %s', (src) =>
        createRewriterTest({
            src,
            expected: src,
            assignTokenHandlers: (rewriter) => {
                rewriter.on('text', (token) => rewriter.emitText(token));
            },
        })(),
    );
});

it.each([
    ['plain text', 'a'.repeat(16_384)],
    ['a split unknown character reference', `${'a'.repeat(16_381)}&no`],
])('flushes long text while retaining exact raw source and locations: %s', async (_label, chunk) => {
    const rewriter = new RewritingStream();
    let raw = '';
    let end = 0;
    rewriter.on('text', (token, source) => {
        assert.equal(token.sourceCodeLocation!.startOffset, end);
        end = token.sourceCodeLocation!.endOffset;
        raw += source;
        rewriter.emitRaw(source);
    });
    for (let i = 0; i < 16; i++) rewriter.write(chunk);
    assert.isAbove(raw.length, chunk.length * 12);
    rewriter.end();
    await finished(rewriter);
    assert.equal(raw, chunk.repeat(16));
    assert.equal(end, raw.length);
});

it('excludes a discarded EOF tag from raw text after a flush', async () => {
    const rewriter = new RewritingStream();
    let raw = '';
    rewriter.on('text', (_token, source) => {
        raw += source;
    });
    const text = 'a'.repeat(70_000);
    rewriter.write(text);
    // The text is flushed before the end of the input.
    assert.equal(raw, text);
    rewriter.end('<unfinished');
    await finished(rewriter);
    assert.equal(raw, text);
});

it.each([
    ['one chunk', ['<!DOCTYPE html><p>a</p><br><p>b&amp;']],
    ['several chunks', ['<!DOCTYPE html><p>a</', 'p><b', 'r><p>b', '&amp;']],
])('writes the rest of the input unchanged after `stop()`: %s', async (_label, chunks) => {
    const rewriter = new RewritingStream();
    const tagNames: string[] = [];
    let output = '';
    rewriter.on('data', (chunk) => {
        output += chunk;
    });
    rewriter.on('startTag', (token) => {
        tagNames.push(token.tagName);
        if (token.tagName === 'br') rewriter.stop();
        rewriter.emitStartTag({ ...token, tagName: `x-${token.tagName}` });
    });
    for (const chunk of chunks) rewriter.write(chunk);
    rewriter.end();
    await finished(rewriter);
    assert.deepEqual(tagNames, ['p', 'br']);
    assert.equal(output, '<!DOCTYPE html><x-p>a</p><x-br><p>b&amp;');
});

it('writes text and tags that are still buffered when `stop()` is called between writes', async () => {
    const rewriter = new RewritingStream();
    let output = '';
    rewriter.on('data', (chunk) => {
        output += chunk;
    });
    rewriter.write('<p>text<b cla');
    rewriter.stop();
    rewriter.end('ss="x">');
    await finished(rewriter);
    assert.equal(output, '<p>text<b class="x">');
});

it('writes the token after the text unchanged when a `text` listener calls `stop()`', async () => {
    const rewriter = new RewritingStream();
    let output = '';
    rewriter.on('data', (chunk) => {
        output += chunk;
    });
    rewriter.on('text', (token) => {
        rewriter.stop();
        rewriter.emitText(token);
    });
    rewriter.on('startTag', () => rewriter.emitRaw('<changed>'));
    rewriter.end('text<b>more');
    await finished(rewriter);
    assert.equal(output, 'text<b>more');
});
