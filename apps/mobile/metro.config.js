const { getDefaultConfig } = require("expo/metro-config");
const { ServerResponse } = require("node:http");

const config = getDefaultConfig(__dirname);

// Drizzle migrations are bundled as .sql source files.
config.resolver.sourceExts.push("sql");
// expo-sqlite ships a WebAssembly build of SQLite for the web.
config.resolver.assetExts.push("wasm");

// SQLite in the browser shares memory with its worker, which needs an isolated page.
// Expo answers "/" itself, before any middleware of Metro's, so the dev server's two headers
// (the same two a deployment has to send) are set where every response passes.
const writeHead = ServerResponse.prototype.writeHead;
ServerResponse.prototype.writeHead = function (...args) {
  this.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  this.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
  return writeHead.apply(this, args);
};

module.exports = config;
