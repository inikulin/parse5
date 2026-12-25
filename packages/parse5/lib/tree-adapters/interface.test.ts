import { expectTypeOf, it } from 'vitest';
import { parse, type DefaultTreeAdapterMap, type DefaultTreeAdapterTypes, type TreeAdapter } from 'parse5';
import { treeAdapters } from 'parse5-test-utils/utils/common.js';

it('rejects tree adapter maps with inconsistent node types', () => {
    interface UnrelatedNodes {
        node: 'comment' | 'text' | 'doctype' | `element/${string}`;
        parentNode: 'parent';
        childNode: 'child';
        document: 'document';
        documentFragment: 'fragment';
        element: `element/${string}`;
        commentNode: 'comment';
        textNode: 'text';
        template: 'template';
        documentType: 'doctype';
    }

    type ElementCannotHaveChildren = Omit<DefaultTreeAdapterMap, 'element' | 'template'> & {
        element: DefaultTreeAdapterTypes.CommentNode;
        template: DefaultTreeAdapterTypes.CommentNode;
    };

    // @ts-expect-error -- the parser must be able to use parents and children as nodes
    type UnrelatedAdapter = TreeAdapter<UnrelatedNodes>;
    // @ts-expect-error -- elements must be able to contain child nodes
    type InvalidElementAdapter = TreeAdapter<ElementCannotHaveChildren>;

    expectTypeOf<UnrelatedAdapter | InvalidElementAdapter>().not.toBeNever();
});

it('infers document types for the default and htmlparser2 adapters', () => {
    const defaultDoc = parse('<p>text</p>', { treeAdapter: treeAdapters.default });

    expectTypeOf(defaultDoc).toEqualTypeOf<DefaultTreeAdapterTypes.Document>();

    const htmlparser2Doc = parse('<p>text</p>', { treeAdapter: treeAdapters.htmlparser2 });

    expectTypeOf(htmlparser2Doc).toEqualTypeOf(treeAdapters.htmlparser2.createDocument());
});
