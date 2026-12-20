// Expo's recommended lint rules for this app. (The website at the repo
// root has its own config, which skips this folder.)
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { ignores: ['dist/*', '.expo/*'] },
]);
