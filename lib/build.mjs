// Build script: generates lib/client.js from the OFFICIAL
// @deepseek-ai/dsh-client-ui-model-selection browser bundle, patched to add a
// search box to the composer model seat while keeping every official
// interaction (provider grouping, reasoning-effort picker, keyboard
// navigation, error/loading states, toast). The official ui-model-selection
// row is disabled in cordis.patch.yml and this plugin owns the same slot with
// the same deps.
//
// Patch points (all anchored on unique substrings, checked to match exactly
// once so an upstream change fails the build instead of silently drifting):
//   1. module id renamed to "dsh-model-search"
//   2. `query` state added beside the pane state
//   3. `filteredGroups` memo added after `choices` (filters by model name / id
//      / provider name; an empty query passes the groups through unchanged)
//   4. `close` clears the query so the next open starts fresh
//   5. a search <input> injected at the top of the model pane (filters live;
//      ArrowDown/Up move focus into the filtered model list)
//   6. the group list renders `filteredGroups` instead of `state.groups`
//   7. the empty state differentiates "no models" from "no match"
//   8. zh/en dictionaries gain search.placeholder / search.empty
//
// Upstream dependency: @deepseek-ai/dsh-client-ui-model-selection (devDependencies).
// Run `npm install` before building.
//
// Run: node lib/build.mjs  (writes lib/client.js)
import { readFileSync, writeFileSync } from "node:fs"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"

const here = dirname(fileURLToPath(import.meta.url))
const OUT = join(here, "client.js")

// Resolve the upstream official bundle from devDependencies first (portable —
// works in CI and fresh checkouts), then fall back to the desktop app bundle
// for local development without npm install.
function locateUpstream() {
  // 1. devDependencies (portable — works in CI / fresh checkout)
  try {
    const req = createRequire(join(here, "..", "package.json"))
    const resolved = req.resolve("@deepseek-ai/dsh-client-ui-model-selection/lib/client.js")
    readFileSync(resolved, "utf8")
    return resolved
  } catch { /* fall through */ }

  // 2. desktop app bundle (macOS only, for local development without npm install)
  try {
    const desktop = "/Applications/DSH Desktop.app/Contents/Resources/app.asar.unpacked/node_modules/@deepseek-ai/dsh-client-ui-model-selection/lib/client.js"
    readFileSync(desktop, "utf8")
    return desktop
  } catch { /* fall through */ }

  throw new Error("cannot locate @deepseek-ai/dsh-client-ui-model-selection/lib/client.js — run `npm install` first")
}

const SRC = locateUpstream()

// Read upstream version for the copyright header
let upstreamVersion = "unknown"
try {
  const req = createRequire(join(here, "..", "package.json"))
  const pkg = req("@deepseek-ai/dsh-client-ui-model-selection/package.json")
  upstreamVersion = pkg.version
} catch { /* best-effort */ }

// Upstream MIT copyright header to embed in the generated file
const UPSTREAM_HEADER = `/**
 * This file is derived from @deepseek-ai/dsh-client-ui-model-selection v${upstreamVersion}
 * Copyright (c) 2026 DeepSeek
 * Licensed under the MIT License
 *
 * https://www.npmjs.com/package/@deepseek-ai/dsh-client-ui-model-selection
 */
`

let src = readFileSync(SRC, "utf8")

/** Replace a needle that must appear exactly once; fail loudly otherwise. */
function patch(needle, replacement, label) {
  const count = src.split(needle).length - 1
  if (count !== 1) throw new Error(`patch anchor "${label}" matched ${count} time(s), expected exactly 1`)
  src = src.replace(needle, replacement)
}

// 0. search-box CSS, injected once at module load (::placeholder and
// :focus-within cannot be expressed with inline styles)
const SEARCH_CSS = `.dsh-ms-searchbox{box-sizing:border-box;display:flex;align-items:center;gap:6px;height:30px;margin:0 8px 8px;padding:0 8px;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;color:var(--dsw-alias-label-tertiary);background:transparent}.dsh-ms-searchbox:focus-within{border-color:var(--dsw-alias-state-business-primary)}.dsh-ms-searchicon{flex:none;width:16px;height:16px;color:var(--dsw-alias-label-tertiary)}.dsh-ms-search{flex:1;min-width:0;height:100%;border:none;outline:none;background:transparent;color:var(--dsw-alias-label-primary);font-size:13px;line-height:20px;padding:0}.dsh-ms-search::placeholder{color:var(--dsw-alias-label-tertiary)}`
const CSS_INJECT = `\t\t// ==================== dsh-model-search augmentation ====================
\t\tvar __dshMsStyleDone = false;
\t\tfunction __dshMsEnsureCss() {
\t\t\tif (__dshMsStyleDone || typeof document === "undefined") return;
\t\t\t__dshMsStyleDone = true;
\t\t\tif (document.querySelector("style[data-dsh-ms]") !== null) return;
\t\t\tvar tag = document.createElement("style");
\t\t\ttag.dataset.dshMs = "";
\t\t\ttag.textContent = ${JSON.stringify(SEARCH_CSS)};
\t\t\tdocument.head.appendChild(tag);
\t\t}
\t\t__dshMsEnsureCss();`
patch(
  'let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");',
  'let _deepseek_ai_dsh_client_ui_primitives = require("@deepseek-ai/dsh-client-ui-primitives");\n' + CSS_INJECT,
  "primitives require",
)

// 1. module id
patch(
  'id: "@deepseek-ai/dsh-client-ui-model-selection",',
  'id: "dsh-model-search",',
  "module id",
)

// 2. query state (sits beside the pane state so filteredGroups can read it)
patch(
  'const [pane, setPane] = (0, react.useState)("root");',
  'const [pane, setPane] = (0, react.useState)("root");\n\t\t\tconst [query, setQuery] = (0, react.useState)("");',
  "pane state",
)

// 3. filteredGroups memo, appended right after the `choices` memo
const FILTERED_GROUPS = `\t\t\tconst filteredGroups = (0, react.useMemo)(() => {
\t\t\t\tconst q = query.trim().toLowerCase();
\t\t\t\tif (q === "") return state.groups;
\t\t\t\tconst terms = q.split(" ").filter(Boolean);
\t\t\t\treturn state.groups.map((group) => ({
\t\t\t\t\t...group,
\t\t\t\t\tmodels: group.models.filter((model) => {
\t\t\t\t\t\tconst hay = [model.name, model.id, group.id, group.name].filter(Boolean).join(" ").toLowerCase();
\t\t\t\t\t\treturn terms.every((term) => hay.includes(term));
\t\t\t\t\t})
\t\t\t\t})).filter((group) => group.models.length > 0);
\t\t\t}, [state.groups, query]);`
patch(
  "}))), [state.groups]);",
  "}))), [state.groups]);\n" + FILTERED_GROUPS,
  "choices memo",
)

// 4. closing clears the query so the next open starts fresh
patch(
  'setOpen(false);\n\t\t\t\tsetPane("root");\n\t\t\t\tif (restoreFocus) queueMicrotask(() => {',
  'setOpen(false);\n\t\t\t\tsetPane("root");\n\t\t\t\tsetQuery("");\n\t\t\t\tif (restoreFocus) queueMicrotask(() => {',
  "close function",
)

// 4a. searchInputRef — needed for auto-focus
patch(
  "const itemRefs = (0, react.useRef)([]);",
  "const itemRefs = (0, react.useRef)([]);\n\t\t\tconst searchInputRef = (0, react.useRef)(null);",
  "itemRefs declaration",
)

// 4b. auto-focus the search input when the model pane opens
patch(
  '}, [open]);\n\t\t\tif (!available) return null;',
  '}, [open]);\n\t\t\t(0, react.useEffect)(() => {\n\t\t\t\tif (open && pane === "model" && searchInputRef.current) {\n\t\t\t\t\tsearchInputRef.current.focus();\n\t\t\t\t}\n\t\t\t}, [open, pane]);\n\t\t\tif (!available) return null;',
  "closeOutside useEffect",
)

// 5. search input, injected as the first child of the model pane. The anchor
// is the unique model-pane Fragment head; the input lands right after
// `children: [` so it sits above the loading/error/failure/groups columns.
const SEARCH_INPUT = `\t\t\t\t\t\t\t\t(0, react_jsx_runtime.jsx)("div", {
\t\t\t\t\t\t\t\t\tclassName: "dsh-ms-searchbox",
\t\t\t\t\t\t\t\t\tstyle: { boxSizing: "border-box", display: "flex", alignItems: "center", gap: "6px", height: "32px", minHeight: "32px", flexShrink: "0", margin: "0 8px 8px", padding: "0 10px", border: "1px solid var(--dsw-alias-border-l2)", borderRadius: "8px", background: "transparent" },
\t\t\t\t\t\t\t\t\tchildren: [
\t\t\t\t\t\t\t\t\t\t(0, react_jsx_runtime.jsx)(_deepseek_ai_dsh_client_ui_primitives.IconSearchOutline16, { className: "dsh-ms-searchicon", style: { width: "16px", height: "16px", flex: "none", color: "var(--dsw-alias-label-tertiary)" } }),
\t\t\t\t\t\t\t\t\t\t(0, react_jsx_runtime.jsx)("input", {
\t\t\t\t\t\t\t\t\t\t\tref: searchInputRef,
\t\t\t\t\t\t\t\t\t\t\ttype: "text",
\t\t\t\t\t\t\t\t\t\t\tclassName: "dsh-ms-search",
\t\t\t\t\t\t\t\t\t\t\tplaceholder: t("search.placeholder"),
\t\t\t\t\t\t\t\t\t\t\tvalue: query,
\t\t\t\t\t\t\t\t\t\t\t"aria-label": t("search.placeholder"),
\t\t\t\t\t\t\t\t\t\t\tautoComplete: "off",
\t\t\t\t\t\t\t\t\t\t\tspellCheck: false,
\t\t\t\t\t\t\t\t\t\t\tstyle: { flex: "1 1 0%", minWidth: "0", height: "100%", border: "none", outline: "none", background: "transparent", color: "var(--dsw-alias-label-primary)", fontSize: "13px", lineHeight: "20px", padding: "0" },
\t\t\t\t\t\t\t\t\t\t\tonChange: (event) => {
\t\t\t\t\t\t\t\t\t\t\t\tsetQuery(event.target.value);
\t\t\t\t\t\t\t\t\t\t\t},
\t\t\t\t\t\t\t\t\t\t\tonKeyDown: (event) => {
\t\t\t\t\t\t\t\t\t\t\t\tif (event.key === "Escape" && query !== "") {
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.preventDefault();
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.stopPropagation();
\t\t\t\t\t\t\t\t\t\t\t\t\tsetQuery("");
\t\t\t\t\t\t\t\t\t\t\t\t} else if (event.key === "ArrowDown") {
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.preventDefault();
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.stopPropagation();
\t\t\t\t\t\t\t\t\t\t\t\t\tconst items = itemRefs.current.filter((item) => item !== null);
\t\t\t\t\t\t\t\t\t\t\t\t\tif (items.length > 0) items[0].focus();
\t\t\t\t\t\t\t\t\t\t\t\t} else if (event.key === "ArrowUp") {
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.preventDefault();
\t\t\t\t\t\t\t\t\t\t\t\t\tevent.stopPropagation();
\t\t\t\t\t\t\t\t\t\t\t\t\tconst items = itemRefs.current.filter((item) => item !== null);
\t\t\t\t\t\t\t\t\t\t\t\t\tif (items.length > 0) items[items.length - 1].focus();
\t\t\t\t\t\t\t\t\t\t\t\t}
\t\t\t\t\t\t\t\t\t\t\t}
\t\t\t\t\t\t\t\t\t\t})
\t\t\t\t\t\t\t\t\t]
\t\t\t\t\t\t\t\t}),`
patch(
  'pane === "model" && (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [',
  'pane === "model" && (0, react_jsx_runtime.jsxs)(react_jsx_runtime.Fragment, { children: [\n' + SEARCH_INPUT,
  "model pane",
)

// 6. render the filtered groups
patch(
  "children: state.groups.map((group) => {",
  "children: filteredGroups.map((group) => {",
  "group render",
)

// 7. empty state distinguishes "no models" from "no match"
patch(
  'state.status === "ready" && choices.length === 0 && (0, react_jsx_runtime.jsx)("div", {',
  'state.status === "ready" && filteredGroups.length === 0 && (0, react_jsx_runtime.jsx)("div", {',
  "empty state condition",
)
patch(
  'children: t("empty.models")',
  'children: query.trim() === "" ? t("empty.models") : t("search.empty")',
  "empty state message",
)

// 8. dictionaries
patch(
  '"empty.models": "没有可用的模型。",',
  '"empty.models": "没有可用的模型。",\n\t\t\t"search.placeholder": "搜索模型…",\n\t\t\t"search.empty": "没有匹配的模型。",',
  "zh dictionary",
)
patch(
  '"empty.models": "No models available.",',
  '"empty.models": "No models available.",\n\t\t\t"search.placeholder": "Search models…",\n\t\t\t"search.empty": "No matching models.",',
  "en dictionary",
)

// Final sanity checks before writing.
const finalExpect = (needle, label) => {
  if (!src.includes(needle)) throw new Error(`post-patch check failed: missing ${label}`)
}
finalExpect('id: "dsh-model-search"', "renamed module id")
finalExpect('const [query, setQuery] = (0, react.useState)("");', "query state")
finalExpect("filteredGroups", "filteredGroups memo")
finalExpect('className: "dsh-ms-search"', "search input")
finalExpect("children: filteredGroups.map", "filtered group render")
finalExpect('"search.placeholder"', "search dictionary key")
if (src.includes('id: "@deepseek-ai/dsh-client-ui-model-selection"')) {
  throw new Error("post-patch check failed: official module id still present")
}

// Prepend upstream MIT copyright header to the generated file
src = UPSTREAM_HEADER + "\n" + src

writeFileSync(OUT, src, "utf8")
console.log(`wrote ${OUT} (${src.length} bytes) from ${SRC}`)