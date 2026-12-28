const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/**', 'design/**', 'preview/**'] },
  { files: ['scripts/**'], languageOptions: { globals: { __dirname: 'readonly' } } },
]);
