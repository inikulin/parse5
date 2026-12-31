import { expect, expectTypeOf, it } from 'vitest';
import {
    defaultTreeAdapter,
    parse,
    parseFragment,
    Parser,
    serialize,
    serializeOuter,
    type DefaultTreeAdapterMap,
    type DefaultTreeAdapterTypes,
    type ElementCreationContext,
    type ParserOptions,
    type SerializerOptions,
    type TreeAdapter,
    type TreeAdapterTypeMap,
} from 'parse5';
import { treeAdapters } from 'parse5-test-utils/utils/common.js';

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

it('rejects tree adapter maps with inconsistent node types', () => {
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

it('rejects inconsistent node types wherever a type map is given', () => {
    // @ts-expect-error -- the type map is checked in the options
    type InvalidParserOptions = ParserOptions<UnrelatedNodes>;
    // @ts-expect-error -- the type map is checked in the options
    type InvalidSerializerOptions = SerializerOptions<UnrelatedNodes>;
    // @ts-expect-error -- the type map is checked in the creation context
    type InvalidCreationContext = ElementCreationContext<UnrelatedNodes>;

    expectTypeOf<InvalidParserOptions | InvalidSerializerOptions | InvalidCreationContext>().not.toBeNever();

    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => parse<UnrelatedNodes>('')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => parseFragment<UnrelatedNodes>('')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => parseFragment<UnrelatedNodes>(null, '')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => serialize<UnrelatedNodes>('parent')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => serializeOuter<UnrelatedNodes>('text')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => new Parser<UnrelatedNodes>()).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => Parser.parse<UnrelatedNodes>('')).toBeFunction();
    // @ts-expect-error -- the type map is checked without an adapter too
    expectTypeOf(() => Parser.getFragmentParser<UnrelatedNodes>()).toBeFunction();
});

it('accepts an adapter with its own node types', () => {
    interface OwnNode {
        parentNode: OwnParent | null;
    }
    interface OwnParent extends OwnNode {
        childNodes: OwnNode[];
    }
    interface OwnDocument extends OwnParent {
        nodeName: '#document';
    }
    interface OwnFragment extends OwnParent {
        nodeName: '#document-fragment';
    }
    interface OwnElement extends OwnParent {
        tagName: string;
    }
    interface OwnTemplate extends OwnElement {
        content: OwnFragment;
    }
    interface OwnData extends OwnNode {
        value: string;
    }

    type OwnNodes = TreeAdapterTypeMap<
        OwnNode,
        OwnParent,
        OwnNode,
        OwnDocument,
        OwnFragment,
        OwnElement,
        OwnData,
        OwnData,
        OwnTemplate,
        OwnNode
    >;

    const treeAdapter = defaultTreeAdapter as unknown as TreeAdapter<OwnNodes>;
    const document = parse('<p>text', { treeAdapter });
    const fragment = parseFragment(document, '<p>text', { treeAdapter });

    expectTypeOf(document).toEqualTypeOf<OwnDocument>();
    expectTypeOf(fragment).toEqualTypeOf<OwnFragment>();

    expect(serialize(fragment, { treeAdapter })).toBe('<p>text</p>');
    expect(serializeOuter(fragment.childNodes[0], { treeAdapter })).toBe('<p>text</p>');
});
