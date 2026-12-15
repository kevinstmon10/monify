const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const config = getDefaultConfig(__dirname);
// Comparte ../src/core con la web. Solo se vigila esa carpeta (no ../node_modules), así que sus
// imports (firebase) se resuelven desde mobile/node_modules: una sola copia de firebase.
config.watchFolders = [path.resolve(__dirname, "../src/core")];
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];
module.exports = config;
