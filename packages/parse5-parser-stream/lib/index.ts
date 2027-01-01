/* oxlint-disable typescript/no-unsafe-declaration-merging, typescript/explicit-module-boundary-types -- The stream merges event overloads into the class and uses any in its end override. */
import { Writable } from 'node:stream';
import { Parser, type ParserOptions, type TreeAdapterTypeMap, type DefaultTreeAdapterMap } from 'parse5';

/**
 * Streaming HTML parser with scripting support.
 * A [writable stream](https://nodejs.org/api/stream.html#stream_class_stream_writable).
 *
 * @example
 *
 * ```js
 * const ParserStream = require('parse5-parser-stream');
 * const http = require('http');
 * const { finished } = require('node:stream');
 *
 * // Fetch the page content and obtain it's <head> node
 * http.get('http://inikulin.github.io/parse5/', res => {
 *     const parser = new ParserStream();
 *
 *     finished(parser, () => {
 *         console.log(parser.document.childNodes[1].childNodes[0].tagName); //> 'head'
 *     });
 *
 *     res.pipe(parser);
 * });
 * ```
 *
 */
export class ParserStream<T extends TreeAdapterTypeMap = DefaultTreeAdapterMap> extends Writable {
    static getFragmentStream<T extends TreeAdapterTypeMap>(
        fragmentContext?: T['parentNode'] | null,
        options?: ParserOptions<T>,
    ): ParserStream<T> {
        const parser = Parser.getFragmentParser(fragmentContext, options);
        const stream = new ParserStream(options, parser);
        return stream;
    }

    #inputEnded = false;
    private lastChunkWritten = false;
    private writeCallback: undefined | (() => void) = undefined;
    private flushingCharacters = false;

    private readonly pendingHtmlInsertions: string[] = [];
    /** The resulting document node. */
    public get document(): T['document'] {
        return this.parser.document;
    }
    public getFragment(): T['documentFragment'] {
        return this.parser.getFragment();
    }

    /**
     * Synchronously delivers buffered character tokens and inserts pending text without ending the input stream.
     * Incomplete tags and character references are retained for subsequent writes. This does not resume a
     * suspended script or process queued writes, and must not be called from a parser callback.
     * Call this at an observable input boundary, such as the end of a `document.write()` call or a networking task.
     * Ordinary stream writes do not flush pending text, so splitting input across writes does not split text runs.
     *
     * Flushing splits character-token runs. Their source locations do not extend through subsequently
     * ignored input, such as CDATA delimiters or the leading newline in a `pre` element, so text-node
     * source ranges can differ from parsing without flushing.
     *
     * @example
     *
     * ```js
     * const stream = new ParserStream();
     * stream.write('<p>hello');
     * stream.flushCharacters();
     * // The paragraph's text is now available in `stream.document`.
     * stream.end(' world</p>');
     * ```
     */
    public flushCharacters(): void {
        if (this.flushingCharacters) {
            throw new Error('Cannot flush characters recursively');
        }
        this.flushingCharacters = true;
        try {
            this.parser.tokenizer.flushCharacters();
            this.parser._flushPendingText();
        } finally {
            this.flushingCharacters = false;
        }
    }

    /**
     * @param options - Parsing options.
     */
    constructor(
        options?: ParserOptions<T>,
        public parser = new Parser<T>(options),
    ) {
        super({ decodeStrings: false });

        const resume = (): void => {
            if (this.destroyed) return;

            for (let i = this.pendingHtmlInsertions.length - 1; i >= 0; i--) {
                this.parser.tokenizer.insertHtmlAtCurrentPos(this.pendingHtmlInsertions[i]);
            }

            this.pendingHtmlInsertions.length = 0;

            //NOTE: keep parsing if we don't wait for the next input chunk
            this.parser.tokenizer.resume(this.writeCallback);
        };

        const documentWrite = (html: string): void => {
            if (!this.parser.stopped) {
                this.pendingHtmlInsertions.push(html);
            }
        };

        const scriptHandler = (scriptElement: T['element']): void => {
            if (this.listenerCount('script') > 0) {
                this.parser.tokenizer.pause();
                this.emit('script', scriptElement, documentWrite, resume);
            }
        };

        this.parser.scriptHandler = scriptHandler;

        // `end(callback)` and subclasses that change or batch chunks can leave every chunk unmarked, so end the input
        // once all writes are done.
        this.once('prefinish', () => {
            if (!this.#inputEnded) {
                this.parser.tokenizer.write('', true);
            }
        });
    }

    //WritableStream implementation
    override _destroy(error: Error | null, callback: (error: Error | null) => void): void {
        this.parser.stopped = true;
        this.parser.tokenizer.pause();
        this.parser._flushPendingText();
        callback(error);
    }

    override _write(chunk: string, _encoding: string, callback: () => void): void {
        if (typeof chunk !== 'string') {
            throw new TypeError('Parser can work only with string streams.');
        }

        // `end()` queues an empty chunk behind a last write that is still waiting.
        if (this.#inputEnded) {
            callback();
            return;
        }

        this.writeCallback = callback;
        // `end()` may be called while writes are still queued, e.g. behind a suspended script. Only the chunk that has
        // nothing queued after it is the last one.
        this.#inputEnded = this.lastChunkWritten && this.writableLength === chunk.length;
        this.parser.tokenizer.write(chunk, this.#inputEnded, this.writeCallback);
    }

    // `end` is overridden instead of using `_final`, so that when the chunk `end()` writes is marked last, the input ends
    // before a subclass's `_final` and exceptions from `onParseError` are thrown rather than emitted as `error`.

    // oxlint-disable-next-line typescript/no-explicit-any
    override end(chunk?: any, encoding?: any, callback?: any): any {
        // `end(callback)` writes no chunk, and a subclass's `_final` can still add text behind the queued ones.
        this.lastChunkWritten ||= typeof chunk !== 'function';
        return super.end(chunk || '', encoding as BufferEncoding, callback as (() => void) | undefined);
    }
}

export interface ParserStream<T extends TreeAdapterTypeMap = DefaultTreeAdapterMap> {
    /**
     * Raised when parser encounters a `<script>` element. If this event has listeners, parsing will be suspended once
     * it is emitted. So, if `<script>` has the `src` attribute, you can fetch it, execute and then resume parsing just
     * like browsers do.
     *
     * @example
     *
     * ```js
     * const ParserStream = require('parse5-parser-stream');
     * const http = require('http');
     *
     * const parser = new ParserStream();
     *
     * parser.on('script', (scriptElement, documentWrite, resume) => {
     *     const src = scriptElement.attrs.find(({ name }) => name === 'src').value;
     *
     *     http.get(src, res => {
     *         // Fetch the script content, execute it with DOM built around `parser.document` and
     *         // `document.write` implemented using `documentWrite`.
     *         ...
     *         // Then resume parsing.
     *         resume();
     *     });
     * });
     *
     * parser.end('<script src="example.com/script.js"></script>');
     * ```
     *
     * @param event - Name of the event
     * @param handler
     */
    on(
        event: 'script',
        handler: (scriptElement: T['element'], documentWrite: (html: string) => void, resume: () => void) => void,
    ): void;
    /**
     * Base event handler.
     *
     * @param event - Name of the event
     * @param handler - Event handler
     */
    // oxlint-disable-next-line typescript/no-explicit-any
    on(event: string, handler: (...args: any[]) => void): this;
}
