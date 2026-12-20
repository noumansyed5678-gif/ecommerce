// Metro (the bundler) only watches this folder by default. The app also
// uses ../shared (workout logic and data calls shared with the website),
// so watch it too. Shared files import nothing at runtime from
// node_modules, so this app's own node_modules stay the only ones used.
const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.watchFolders = [path.resolve(__dirname, '../shared')];

module.exports = config;
