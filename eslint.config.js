import eslint from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import noSecrets from 'eslint-plugin-no-secrets'
import { projectStructurePlugin } from 'eslint-plugin-project-structure'
import security from 'eslint-plugin-security'
import simpleImportSort from 'eslint-plugin-simple-import-sort'
import tsdoc from 'eslint-plugin-tsdoc'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig(
  // Skill references are config templates for other projects, not code of this repo.
  globalIgnores(['dist/**', 'coverage/**', '*.cjs', '*.d.ts', '.agents/skills/**/references/**']),
  eslint.configs.recommended,
  tseslint.configs.recommended,
  security.configs.recommended,
  {
    languageOptions: {
      globals: globals.node,
    },
    plugins: {
      tsdoc,
      'no-secrets': noSecrets,
      'simple-import-sort': simpleImportSort,
    },
    rules: {
      'no-console': 'error',
      curly: ['error', 'all'],
      'tsdoc/syntax': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/no-inferrable-types': 'off',
      'simple-import-sort/imports': [
        'error',
        {
          groups: [
            // Node.js built-in modules
            ['^node:'],
            // Packages
            ['^@?\\w'],
            // Parent imports, then same-folder imports
            ['^\\.\\.(?!/?$)', '^\\.\\./?$'],
            ['^\\./'],
          ],
        },
      ],
      'simple-import-sort/exports': 'error',
      // Source-to-sink analysis lives in the audit-security skill: object injection is too noisy here.
      'security/detect-object-injection': 'off',
      // The site reads its own content files by computed path: the rule flags every call. Path traversal is
      // covered by the controllers' tests and by the audit-security skill.
      'security/detect-non-literal-fs-filename': 'off',
      // The coherence checks build their patterns from the repository's own file names, never from a request.
      'security/detect-non-literal-regexp': 'off',
      // Heuristic false positives: the route patterns use optional groups separated by "/", with no ambiguity.
      'security/detect-unsafe-regex': 'off',
      'no-secrets/no-secrets': ['error', { tolerance: 4.5 }],
    },
  },
  {
    files: ['src/**/*.ts'],
    ignores: ['src/**/*.spec.ts'],
    rules: {
      'max-lines': ['error', { max: 150, skipBlankLines: true, skipComments: true }],
    },
  },
  {
    // The tree of src/: only the folders and file names declared here are allowed.
    // A new layer is declared here first, then in .dependency-cruiser.cjs if it has dependency rules.
    files: ['src/**/*.ts'],
    plugins: { 'project-structure': projectStructurePlugin },
    rules: {
      'project-structure/folder-structure': [
        'error',
        {
          structure: [
            {
              name: 'src',
              children: [
                { name: '{kebab-case}.ts' },
                { name: '{kebab-case}.spec.ts' },
                { name: 'content', children: [{ name: '{kebab-case}.ts' }, { name: '{kebab-case}.spec.ts' }] },
                {
                  name: 'controllers',
                  children: [
                    { name: '{kebab-case}.controller.ts' },
                    { name: '{kebab-case}.controller.spec.ts' },
                    { name: 'index.ts' },
                  ],
                },
                { name: 'http', children: [{ name: '{kebab-case}.ts' }, { name: '{kebab-case}.spec.ts' }] },
                { name: 'logging', children: [{ name: '{kebab-case}.ts' }, { name: '{kebab-case}.spec.ts' }] },
                {
                  name: 'routing',
                  children: [{ name: '{kebab-case}.ts' }, { name: '{kebab-case}.spec.ts' }, { name: 'index.ts' }],
                },
                { name: 'utils', children: [{ name: '{kebab-case}.ts' }, { name: '{kebab-case}.spec.ts' }] },
              ],
            },
          ],
        },
      ],
    },
  },
)
