import { defineConfig } from 'oxlint';

/**
 * Rules turned off (each group says why they do not fit this code).
 *
 * @param rules The names of the rules.
 * @returns The rules, each turned off.
 */
const off = (...rules: string[]): Record<string, 'off'> => Object.fromEntries(rules.map((rule) => [rule, 'off']));

export default defineConfig({
    plugins: ['eslint', 'typescript', 'unicorn', 'oxc', 'import', 'jsdoc', 'node', 'promise', 'vitest'],
    // Enable these categories broadly and opt in to restriction rules individually.
    categories: {
        correctness: 'error',
        suspicious: 'error',
        pedantic: 'error',
        perf: 'error',
        style: 'error',
    },
    options: { typeAware: true, reportUnusedDisableDirectives: 'error' },
    env: { node: true, es2022: true },
    ignorePatterns: ['test/data/', 'packages/*/dist/', 'test/dist/', 'docs/build/', 'coverage/'],
    rules: {
        eqeqeq: ['error', 'smart'],
        'no-undef': 'error',
        'no-useless-assignment': 'error',
        'one-var': ['error', 'never'],
        'func-style': ['error', 'declaration', { allowArrowFunctions: true }],
        'prefer-arrow-callback': ['error', { allowNamedFunctions: true }],
        'prefer-destructuring': ['error', { object: true, array: false }],
        'capitalized-comments': [
            'error',
            'always',
            // (Lines continuing a comment continue its sentence.)
            { ignorePattern: 'oxfmt-ignore', ignoreConsecutiveComments: true },
        ],
        yoda: ['error', 'never'],
        curly: ['error', 'multi-line'],
        'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
        'unicorn/numeric-separators-style': ['error', { hexadecimal: { onlyIfContainsSeparator: true } }],
        'typescript/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
        'typescript/switch-exhaustiveness-check': ['error', { considerDefaultExhaustiveForUnions: true }],

        // Opt in to individual restriction rules.
        'no-alert': 'error',
        'no-console': 'error',
        'no-div-regex': 'error',
        'no-empty': 'error',
        'no-empty-function': 'error',
        'no-implicit-globals': 'error',
        'no-proto': 'error',
        'no-regex-spaces': 'error',
        'no-restricted-globals': 'error',
        'no-restricted-imports': 'error',
        'no-restricted-properties': 'error',
        'no-sequences': 'error',
        'no-var': 'error',
        'no-void': 'error',
        'unicode-bom': 'error',
        'import/extensions': 'error',
        'import/no-amd': 'error',
        'import/no-commonjs': 'error',
        'import/no-cycle': 'error',
        'import/no-dynamic-require': 'error',
        'import/no-webpack-loader-syntax': 'error',
        'import/unambiguous': 'error',
        'jsdoc/check-access': 'error',
        'node/handle-callback-err': 'error',
        'node/no-new-require': 'error',
        'node/no-path-concat': 'error',
        'node/no-process-env': 'error',
        'oxc/bad-bitwise-operator': 'error',
        'oxc/no-barrel-file': 'error',
        'promise/catch-or-return': 'error',
        'promise/spec-only': 'error',
        'typescript/explicit-function-return-type': ['error', { allowExpressions: true }],
        'typescript/explicit-module-boundary-types': 'error',
        'typescript/no-dynamic-delete': 'error',
        'typescript/no-empty-object-type': 'error',
        'typescript/no-explicit-any': 'error',
        'typescript/no-import-type-side-effects': 'error',
        'typescript/no-invalid-void-type': 'error',
        'typescript/no-namespace': 'error',
        'typescript/no-non-null-assertion': 'warn',
        'typescript/no-require-imports': 'error',
        'typescript/no-restricted-types': 'error',
        'typescript/no-var-requires': 'error',
        'typescript/prefer-literal-enum-member': 'error',
        'typescript/use-unknown-in-catch-callback-variable': 'error',
        'unicorn/no-abusive-eslint-disable': 'error',
        'unicorn/no-anonymous-default-export': 'error',
        'unicorn/no-array-for-each': 'error',
        'unicorn/no-document-cookie': 'error',
        'unicorn/no-length-as-slice-end': 'error',
        'unicorn/no-magic-array-flat-depth': 'error',
        'unicorn/no-process-exit': 'error',
        'unicorn/prefer-modern-math-apis': 'error',
        'unicorn/prefer-module': 'error',
        'unicorn/prefer-node-protocol': 'error',
        'unicorn/prefer-number-properties': 'error',

        // Existing state machines use compact branches, numeric states, sparse switches and indexed loops.
        ...off(
            'max-depth',
            'typescript/prefer-enum-initializers',
            'typescript/no-unsafe-enum-comparison',
            'typescript/no-unsafe-enum-assignment',
            'typescript/prefer-for-of',
            'no-multi-assign',
        ),
        // Preserve parser truthiness checks, sentinel comparisons and legacy string operations.
        ...off(
            'typescript/strict-boolean-expressions',
            'typescript/prefer-nullish-coalescing',
            'unicorn/prefer-string-slice',
            'unicorn/prefer-string-replace-all',
            'unicorn/prefer-at',
            'eslint/prefer-object-has-own',
            'typescript/prefer-string-starts-ends-with',
        ),
        // Keep existing API names and implementation styles without rewriting the parser.
        ...off(
            'no-underscore-dangle',
            'typescript/parameter-properties',
            'typescript/prefer-readonly',
            'typescript/no-unnecessary-type-assertion',
            'typescript/consistent-generic-constructors',
            'unicorn/prefer-single-call',
            'unicorn/consistent-function-scoping',
            'unicorn/no-array-sort',
            'func-names',
            'no-implicit-coercion',
            'no-shadow',
        ),
        // Preserve current documentation and module layout.
        ...off(
            'jsdoc/require-param',
            'jsdoc/require-returns',
            'no-warning-comments',
            'import/no-namespace',
            'import/first',
            'import/max-dependencies',
            'require-unicode-regexp',
            'prefer-named-capture-group',
        ),
        // Node streams expose callback APIs.
        ...off('promise/prefer-await-to-callbacks'),
        // The parser uses numeric constants and short local names.
        ...off('no-magic-numbers', 'id-length'),
        // Text is encoded in UTF-16 code units.
        ...off('unicorn/prefer-code-point'),
        // The parser and tree adapters use null as a sentinel value.
        ...off('unicorn/no-null'),
        // Modern syntax and the runtime's features are fine.
        ...off(
            'no-continue',
            'no-ternary',
            'no-nested-ternary',
            'unicorn/no-nested-ternary',
            'no-await-in-loop',
            'promise/avoid-new',
            'node/no-sync',
            'import/no-nodejs-modules',
        ),
        // Async functions without `await` return their values and errors as promises.
        ...off('require-await', 'typescript/require-await'),
        // Sizes, and orders that do not follow the code's structure.
        ...off(
            'max-params',
            'max-statements',
            'max-lines',
            'max-lines-per-function',
            'max-classes-per-file',
            'unicorn/max-nested-calls',
            'sort-keys',
            'no-inline-comments',
            'init-declarations',
        ),
        // Keep the existing import and export layout.
        ...off(
            'sort-imports',
            'import/consistent-type-specifier-style',
            'import/no-named-export',
            'import/prefer-default-export',
            'import/group-exports',
            'import/exports-last',
        ),
        // Keep the existing spelling of hex literals.
        ...off('unicorn/number-literal-case'),
        // TypeScript has the types (and infers them for readonly values and assertions).
        ...off(
            'jsdoc/require-param-type',
            'jsdoc/require-returns-type',
            'jsdoc/require-yields-type',
            'jsdoc/require-throws-type',
            'typescript/prefer-readonly-parameter-types',
            'typescript/no-unsafe-type-assertion',
        ),
        // Preserve the existing method signature syntax.
        ...off('typescript/method-signature-style'),
        // Data-driven tests share helpers and use explicit boolean expectations.
        ...off(
            'vitest/prefer-expect-assertions',
            'vitest/no-conditional-in-test',
            'vitest/no-importing-vitest-globals',
            'vitest/require-hook',
            'vitest/max-expects',
            'vitest/prefer-describe-function-title',
            'vitest/prefer-to-be-truthy',
            'vitest/prefer-to-be-falsy',
            'vitest/consistent-test-it',
            'vitest/prefer-lowercase-title',
            'vitest/require-top-level-describe',
            'vitest/prefer-each',
            'vitest/prefer-strict-equal',
            'vitest/require-mock-type-parameters',
            'vitest/prefer-to-have-length',
            'vitest/padding-around-test-blocks',
            'vitest/no-hooks',
        ),
    },
    overrides: [
        {
            files: ['bench/**/*.js'],
            rules: off('no-console'),
        },
        {
            // Fixture helpers register data-driven assertions that Oxlint cannot trace.
            files: ['**/*.test.ts', '**/test/**/*.ts', 'test/**/*.ts'],
            rules: off(
                'typescript/explicit-function-return-type',
                'typescript/explicit-module-boundary-types',
                'typescript/no-non-null-assertion',
                'typescript/strict-void-return',
                'vitest/expect-expect',
                'vitest/valid-title',
            ),
        },
    ],
});
