// The Expo default. Only under Jest, import("x") becomes a require: its sandbox has no dynamic import (Metro does).
const importAsRequire = ({ template }) => {
  const build = template.expression("Promise.resolve().then(() => { const m = require(SOURCE); return m && m.__esModule ? m : { default: m }; })");
  return { visitor: { CallExpression: (path) => path.node.callee.type === "Import" && path.replaceWith(build({ SOURCE: path.node.arguments[0] })) } };
};

module.exports = (api) => ({ plugins: api.env("test") ? [importAsRequire] : [], presets: ["babel-preset-expo"] });
