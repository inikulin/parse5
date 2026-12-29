import { TAG_ID } from '../common/html.js';
import { TokenizerMode } from './index.js';

/**
 * @internal Get the tokenizer state that reads the contents of the HTML element with the given tag ID. Returns
 * `undefined` for other tags, and for `noscript` with scripting disabled; their contents are read in the current state.
 */
export function getContentState(
    tn: TAG_ID,
    scriptingEnabled: boolean,
): (typeof TokenizerMode)[keyof typeof TokenizerMode] | undefined {
    switch (tn) {
        case TAG_ID.TITLE:
        case TAG_ID.TEXTAREA: {
            return TokenizerMode.RCDATA;
        }
        case TAG_ID.STYLE:
        case TAG_ID.XMP:
        case TAG_ID.IFRAME:
        case TAG_ID.NOEMBED:
        case TAG_ID.NOFRAMES: {
            return TokenizerMode.RAWTEXT;
        }
        case TAG_ID.NOSCRIPT: {
            return scriptingEnabled ? TokenizerMode.RAWTEXT : undefined;
        }
        case TAG_ID.SCRIPT: {
            return TokenizerMode.SCRIPT_DATA;
        }
        case TAG_ID.PLAINTEXT: {
            return TokenizerMode.PLAINTEXT;
        }
        default: {
            return undefined;
        }
    }
}
