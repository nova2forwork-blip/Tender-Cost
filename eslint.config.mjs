import tc from "./tools/eslint-rules.mjs";

const browser = Object.fromEntries(["window", "document", "navigator", "localStorage", "sessionStorage", "location", "history", "fetch", "console", "performance", "setTimeout", "clearTimeout", "setInterval", "clearInterval",
  "requestAnimationFrame", "cancelAnimationFrame", "URL", "URLSearchParams", "Blob", "FileReader", "Event", "CustomEvent", "KeyboardEvent", "MouseEvent", "HTMLElement", "Element", "NodeFilter", "HTMLInputElement", "Node", "MutationObserver", "ResizeObserver",
  "IntersectionObserver", "AbortController", "crypto", "getComputedStyle", "matchMedia", "CSS", "alert", "confirm", "prompt", "atob", "btoa", "TextEncoder", "TextDecoder"].map(k => [k, "readonly"]));
const all = { "no-warning-comments": ["error", { terms: ["todo", "fixme", "xxx", "hack"], location: "start" }], "tc/no-commented-code": "error", "no-undef": "error", "no-dupe-keys": "error", "no-unreachable": "error", "no-const-assign": "error", "no-redeclare": "error",
  "tc/t-is-translator": "error", "tc/jsx-defined": "error", "tc/no-browser-dialog": "error", "tc/no-utc-day": "error", "tc/no-silent-save": "error" };

export default [
  { ignores: ["dist/**", "node_modules/**"] },
  { files: ["src/**/*.{js,jsx}"], plugins: { tc }, languageOptions: { ecmaVersion: "latest", sourceType: "module", globals: browser, parserOptions: { ecmaFeatures: { jsx: true } } }, linterOptions: { reportUnusedDisableDirectives: "error" }, rules: all },
  { files: ["src/**/*.{js,jsx}"], ignores: ["src/core.jsx"], rules: { "tc/balance-in-core": "error", "tc/stock-in-core": "error", "tc/no-waste-literal": "error" } },
  { files: ["src/{procurement,accounting,home,ui}.jsx", "src/excel.js"], rules: { "tc/hidden-safe": "error" } },
  { files: ["src/excel.js"], rules: { "tc/excel-is-thai": "error" } },
];
