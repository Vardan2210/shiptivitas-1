/**
 * react-scripts 2 / webpack-dev-server 3 require `spdy` at startup.
 * spdy depends on http-deceiver, which calls process.binding('http_parser').
 * That binding was removed in modern Node, and this app never uses spdy
 * on Node 10+ (webpack-dev-server falls back to https.createServer).
 */
const Module = require('module');
const originalRequire = Module.prototype.require;

Module.prototype.require = function (id) {
  if (id === 'spdy') {
    return {};
  }
  return originalRequire.apply(this, arguments);
};
