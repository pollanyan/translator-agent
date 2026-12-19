import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import globals from 'globals'
import prettier from 'eslint-config-prettier'

/**
 * ESLint 9 flat config。
 *
 * 两条项目特定的边界（改动前请先读 docs/delivery/SPEC.md 附录 A）：
 * 1. recovery-v1.* 与 .cache/ 是逆向取证副本，内部含原插件业务字符串，一律不 lint、不格式化；
 * 2. tests/comparison/{snapshots,fixtures} 是逐字节比对的固定 DOM 输入，不可改写。
 *
 * 规则集刻意不做类型感知（type-checked）：项目用 Node 原生类型剥离 + 双 tsconfig，
 * 类型检查由 `npm run typecheck` 负责；这里只管语法、未使用变量与安全类问题。
 */
export default tseslint.config(
  {
    ignores: [
      'node_modules/**',
      'dist/**',
      'coverage/**',
      'recovery-v1.35.4-unpack/**',
      'recovery-v1.35.4-functions/**',
      'recovery-v1.36.5-unpack/**',
      'recovery-v1.36.5-functions/**',
      '.cache/**',
      'tests/comparison/results/**',
      'tests/comparison/snapshots/**',
      'tests/comparison/fixtures/**',
      'docs/process/reports/**',
      'public/_locales/**',
      'public/icons/**',
      '.workbuddy/**',
      'CHANGELOG.md',
      'LICENSE',
    ],
  },

  js.configs.recommended,
  ...tseslint.configs.recommended,

  {
    files: ['**/*.{js,mjs,ts}'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.webextensions,
      },
    },
    rules: {
      // TS 文件里的类型与命名空间由 tsc / @types 解析，基础 no-undef 会误报
      'no-undef': 'off',
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrorsIgnorePattern: '^_',
          // `const { omitted, ...rest } = obj` 是有意剔除字段，不是未使用变量
          ignoreRestSiblings: true,
        },
      ],
      // 既有代码大量使用 any；改成 unknown 需要动业务逻辑，不属于风格整理范围
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/no-empty-object-type': 'off',
      // 状态机里存在有意的 while(true) / 恒定条件守卫
      'no-constant-condition': ['error', { checkLoops: false }],
    },
  },

  /**
   * 领域例外（按文件精确豁免，不做全局关闭）。
   *
   * 下面这些正则里的 CJK 组合字符、NBSP / 全角空格、控制字符是**复刻行为本身**：
   * 段落预过滤、富文本切分、语言检测都靠它们判定「无需翻译」与空白形态。
   * 为迁就 linter 去改写这些字符类会直接改变翻译结果（SPEC 附录 A.4）。
   * 因此只在这 6 个文件里关掉相应规则，其余源码仍受完整保护。
   */
  {
    files: [
      'src/content/html-sanitize.ts',
      'src/content/language-detect.ts',
      'src/content/paragraph-prefilter.ts',
      'src/content/scanner.ts',
      'src/shared/text.ts',
      'tests/content/paragraph-prefilter.test.ts',
    ],
    rules: {
      'no-control-regex': 'off',
      'no-misleading-character-class': 'off',
      'no-irregular-whitespace': 'off',
    },
  },

  // eslint-config-prettier 关闭所有与格式化冲突的规则，必须放最后
  prettier,
)
