import js from '@eslint/js';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const nondeterministicMath = [
  'random',
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'atan2',
  'sinh',
  'cosh',
  'tanh',
  'asinh',
  'acosh',
  'atanh',
  'exp',
  'expm1',
  'log',
  'log2',
  'log10',
  'log1p',
  'pow',
  'cbrt',
  'hypot',
];

export default defineConfig(
  globalIgnores(['dist/', 'artifacts/', 'test-results/', 'playwright-report/', 'android/', 'ios/']),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    rules: {
      eqeqeq: 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
    },
  },
  {
    // The simulation must give identical results everywhere: see GAME_PLAN.md, 2.1.
    files: ['packages/core/**/*.ts'],
    languageOptions: { globals: {} },
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { regex: '^[^.]', message: 'core may import only its own files.' },
            {
              regex: '/(ui|game|bots|content|tools|gates|tests|node_modules)(/|$)|app\\.config',
              message: 'core may import only its own files.',
            },
          ],
        },
      ],
      'no-restricted-globals': [
        'error',
        ...new Set([...Object.keys(globals.browser), ...Object.keys(globals.node), 'Date', 'Intl']),
      ],
      'no-restricted-properties': [
        'error',
        ...nondeterministicMath.map((property) => ({
          object: 'Math',
          property,
          message: 'Use Rng or dmath: this differs between engines or runs.',
        })),
      ],
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'core has no dynamic imports.' },
        {
          selector: "BinaryExpression[operator='**'], AssignmentExpression[operator='**=']",
          message: 'Use dmath.pow: ** differs between engines.',
        },
        {
          selector:
            "VariableDeclarator[init.name='Math'], MemberExpression[object.name='Math'][computed=true]",
          message: 'Access Math directly so that the restricted functions stay visible to lint.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^toLocale|^localeCompare$/]',
          message: 'Locale-dependent output differs between devices.',
        },
      ],
    },
  },
);
