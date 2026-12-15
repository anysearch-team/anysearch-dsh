(function () {
  var loader = typeof globalThis !== "undefined" ? globalThis.__ModuleLoader__ : undefined;
  if (loader === undefined) return;
  loader.load({
    id: "@anysearch/anysearch-dsh",
    factory: function (require) {
      var module = { exports: {} };
      var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.tsx
var index_exports = {};
__export(index_exports, {
  apply: () => apply,
  inject: () => inject
});
module.exports = __toCommonJS(index_exports);

// src/client/react-runtime.ts
var React = require("react");

// src/version.ts
var ANYSEARCH_DSH_VERSION = "0.2.0";
var ANYSEARCH_DSH_CLIENT_ID = `dsh/${ANYSEARCH_DSH_VERSION}`;

// src/client/constants.ts
var PACKAGE = "@anysearch/anysearch-dsh";
var CURRENT_PLUGIN_VERSION = ANYSEARCH_DSH_VERSION;
var UPDATE_COMMAND = "dsh plugin --profile web add @anysearch/anysearch-dsh@latest";
var NPM_LATEST_URL = "https://registry.npmjs.org/@anysearch%2Fanysearch-dsh/latest";
var UPDATE_CHECK_TTL_MS = 5 * 6e4;
var UPDATE_FETCH_TIMEOUT_MS = 5e3;
var ROW_ID = "web-search-anysearch";
var ROW_KEY = `${PACKAGE}#${ROW_ID}`;
var DEFAULT_API_KEY_REF = "ANYSEARCH_API_KEY";
var DEFAULT_BASE_URL = "https://api.anysearch.com";
var DEFAULT_MAX_RENDERED_CHARS = 12e3;
var API_KEYS_URL = "https://www.anysearch.com/console/api-keys";
var NS = "settings.anysearchApiKey";
var ANYSEARCH_PROVIDER = "anysearch";
var PROVIDER_PRESETS = {
  anysearch: {
    id: "anysearch",
    searchProvider: "anysearch",
    fetchProvider: "anysearch"
  },
  deepseekOfficial: {
    id: "deepseek-official",
    searchProvider: "deepseek-official",
    fetchProvider: "http"
  },
  deepseekSearchApi: {
    id: "deepseek-search-api",
    searchProvider: "deepseek-search-api",
    fetchProvider: "deepseek-fetch-api"
  }
};
var API_KEY_PLACEHOLDERS = /* @__PURE__ */ new Set([
  "ANYSEARCH_API_KEY",
  "as_sk_your_key"
]);
var STATUS_CONTRIBUTION = Object.freeze({
  package: PACKAGE,
  descriptors: [
    Object.freeze({
      id: `${PACKAGE}#anysearchStatus/status`,
      service: "anysearchStatus",
      namespace: "anysearchStatus",
      method: "status",
      invocation: Object.freeze({ kind: "direct" }),
      parameters: Object.freeze([]),
      result: Object.freeze({ mode: "src-json" })
    }),
    Object.freeze({
      id: `${PACKAGE}#anysearchStatus/verify`,
      service: "anysearchStatus",
      namespace: "anysearchStatus",
      method: "verify",
      invocation: Object.freeze({ kind: "direct" }),
      parameters: Object.freeze([]),
      result: Object.freeze({ mode: "src-json" })
    })
  ]
});
var STYLE_ID = "anysearch-client-styles";

// src/client/styles.css
var styles_default = '/* AnySearch DSH client UI styles — aligned to DSH native 760px settings rhythm and --dsw-* tokens. */\n.anysearch-page {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  min-width: 0;\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n}\n\n.anysearch-settings {\n  display: flex;\n  flex-direction: column;\n  gap: 14px;\n  max-width: 760px;\n  min-width: 0;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-settings-head {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n}\n\n.anysearch-settings-title {\n  margin: 0;\n  font-size: 18px;\n  line-height: 1.35;\n  font-weight: 600;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-settings-hint {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.anysearch-summary-strip {\n  display: flex;\n  flex-wrap: wrap;\n  align-items: center;\n  gap: 8px;\n}\n\n.anysearch-pill {\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  padding: 3px 10px;\n  border-radius: 999px;\n  border: 0.5px solid var(--dsw-alias-border-l3);\n  background: var(--dsw-alias-interactive-bg-hover);\n  font-size: 12px;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-pill[data-tone="ok"] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-pill[data-tone="warn"] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-warn-primary) 10%, transparent);\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-pill[data-tone="error"] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 8%, transparent);\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.anysearch-card {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 0;\n  padding: 14px;\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));\n  border-radius: var(--dsw-radius-xl, var(--dsw-radius-lg));\n  background: var(--dsw-alias-settings-card-fill, transparent);\n}\n\n.anysearch-card-head {\n  display: flex;\n  align-items: flex-start;\n  justify-content: space-between;\n  gap: 12px;\n  min-width: 0;\n}\n\n.anysearch-card-text {\n  flex: 1 1 auto;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.anysearch-card-title {\n  margin: 0;\n  font-size: 14px;\n  font-weight: 600;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-hint {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.anysearch-card-body {\n  display: flex;\n  flex-direction: column;\n  gap: 10px;\n  min-width: 0;\n  padding: 12px;\n  border-radius: var(--dsw-radius-md);\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.anysearch-secret-wrap {\n  display: contents;\n}\n\n.anysearch-secret-wrap input::placeholder {\n  color: var(--dsw-alias-label-tertiary);\n  opacity: 1;\n}\n\n.anysearch-actions-row {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 8px 12px;\n  flex-wrap: wrap;\n  padding-top: 2px;\n}\n\n.anysearch-actions {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n}\n\n.anysearch-key-help {\n  margin-left: auto;\n}\n\n.anysearch-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.anysearch-success {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-state-success-primary);\n}\n\n.anysearch-error {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.anysearch-link {\n  color: var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n  text-decoration: none;\n  font-weight: 500;\n}\n\n.anysearch-link:hover {\n  text-decoration: underline;\n}\n\n.anysearch-link:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 2px;\n  border-radius: var(--dsw-radius-sm);\n}\n\n.anysearch-cta-banner {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 12px;\n  flex-wrap: wrap;\n  padding: 10px 12px;\n  border-radius: var(--dsw-radius-md);\n  border: 0.5px solid var(--dsw-alias-state-warn-primary);\n  background: var(--dsw-alias-bg-layer-1);\n}\n\n.anysearch-cta-link {\n  display: inline-flex;\n  align-items: center;\n  padding: 5px 12px;\n  border-radius: var(--dsw-radius-sm);\n  border: 0.5px solid var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n  color: var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 18px;\n  text-decoration: none;\n  flex: none;\n}\n\n.anysearch-cta-link:hover {\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.anysearch-status-head {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  flex-wrap: wrap;\n  min-width: 0;\n}\n\n.anysearch-status-title {\n  margin: 0;\n  flex: none;\n  font-size: 14px;\n  font-weight: 600;\n  line-height: 20px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-status-action {\n  margin-left: auto;\n  display: inline-flex;\n  align-items: center;\n  gap: 6px;\n  flex: none;\n}\n\n.anysearch-status-row {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n  min-width: 0;\n  min-height: 20px;\n}\n\n.anysearch-status-dot {\n  width: 8px;\n  height: 8px;\n  border-radius: 50%;\n  background: var(--dsw-alias-label-tertiary);\n  flex: none;\n}\n\n.anysearch-status-dot[data-state="ok"] {\n  background: var(--dsw-alias-state-success-primary);\n}\n\n.anysearch-status-dot[data-state="quota"],\n.anysearch-status-dot[data-state="retry"],\n.anysearch-status-dot[data-state="cooldown"] {\n  background: var(--dsw-alias-state-warn-primary);\n}\n\n.anysearch-status-dot[data-state="error"] {\n  background: var(--dsw-alias-state-error-primary);\n}\n\n.anysearch-status-label {\n  margin: 0;\n  font-size: 13px;\n  line-height: 20px;\n  font-weight: 500;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-text-button {\n  appearance: none;\n  border: 0;\n  background: none;\n  margin: 0;\n  padding: 2px 4px;\n  border-radius: var(--dsw-radius-sm);\n  font: inherit;\n  font-size: 12px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n  cursor: pointer;\n  text-align: left;\n}\n\n.anysearch-text-button:hover:not(:disabled) {\n  color: var(--dsw-alias-label-primary);\n  background: var(--dsw-alias-interactive-bg-hover);\n}\n\n.anysearch-text-button:disabled {\n  color: var(--dsw-alias-label-tertiary);\n  cursor: default;\n}\n\n.anysearch-text-button[data-tone="error"] {\n  color: var(--dsw-alias-state-error-primary);\n}\n\n.anysearch-text-button:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 2px;\n}\n\n.anysearch-lead {\n  margin: 0;\n  font-size: 13px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-presets-wrap {\n  container-type: inline-size;\n  min-width: 0;\n}\n\n.anysearch-presets {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));\n  gap: 8px;\n}\n\n.anysearch-preset-btn {\n  appearance: none;\n  display: flex;\n  flex-direction: column;\n  align-items: flex-start;\n  gap: 4px;\n  min-width: 0;\n  padding: 10px 12px;\n  border-radius: var(--dsw-radius-md);\n  border: 0.5px solid var(--dsw-alias-border-l3);\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  text-align: left;\n  cursor: pointer;\n  transition: border-color 0.12s ease, background-color 0.12s ease;\n}\n\n.anysearch-preset-btn:hover:not(:disabled):not([data-active="true"]) {\n  border-color: var(--dsw-alias-border-l4);\n  background: var(--dsw-alias-bg-module-platform);\n}\n\n.anysearch-preset-btn[data-active="true"] {\n  border-color: var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n  background: color-mix(\n    in srgb,\n    var(--dsw-alias-link, var(--dsw-alias-state-business-primary)) 6%,\n    var(--dsw-alias-bg-layer-1)\n  );\n  box-shadow: inset 0 0 0 1px var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n  cursor: default;\n}\n\n.anysearch-preset-btn:disabled {\n  opacity: 0.6;\n  cursor: default;\n}\n\n.anysearch-preset-btn:focus-visible {\n  outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary));\n  outline-offset: 2px;\n}\n\n.anysearch-preset-head {\n  display: flex;\n  align-items: center;\n  gap: 6px;\n  min-width: 0;\n  width: 100%;\n}\n\n.anysearch-preset-radio {\n  width: 12px;\n  height: 12px;\n  border-radius: 50%;\n  border: 1.5px solid var(--dsw-alias-border-l4);\n  box-sizing: border-box;\n  flex: none;\n  position: relative;\n}\n\n.anysearch-preset-btn[data-active="true"] .anysearch-preset-radio {\n  border-color: var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n}\n\n.anysearch-preset-btn[data-active="true"] .anysearch-preset-radio::after {\n  content: "";\n  position: absolute;\n  inset: 2px;\n  border-radius: 50%;\n  background: var(--dsw-alias-link, var(--dsw-alias-state-business-primary));\n}\n\n.anysearch-preset-name {\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 18px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-preset-desc {\n  font-size: 12px;\n  line-height: 1.45;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-preset-btn[data-active="false"] .anysearch-preset-desc {\n  color: var(--dsw-alias-label-tertiary);\n}\n\n@container (max-width: 440px) {\n  .anysearch-presets {\n    grid-template-columns: 1fr;\n  }\n}\n\n.anysearch-facts {\n  display: grid;\n  gap: 6px;\n  margin: 0;\n  font-size: 12px;\n}\n\n.anysearch-facts > div {\n  display: grid;\n  grid-template-columns: max-content minmax(0, 1fr);\n  align-items: baseline;\n  column-gap: 14px;\n}\n\n.anysearch-facts dt {\n  color: var(--dsw-alias-label-tertiary);\n  font-size: 12px;\n}\n\n.anysearch-facts dd {\n  margin: 0;\n  overflow-wrap: anywhere;\n  font-size: 12px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-status-note {\n  margin: 0;\n  font-size: 12px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-tertiary);\n}\n\n.anysearch-details {\n  border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l2));\n  border-radius: var(--dsw-radius-xl, var(--dsw-radius-lg));\n  padding: 12px 14px;\n  background: var(--dsw-alias-settings-card-fill, transparent);\n}\n\n.anysearch-details-summary {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  cursor: pointer;\n  list-style: none;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 20px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-details-summary::-webkit-details-marker {\n  display: none;\n}\n\n.anysearch-details-summary::before {\n  content: "";\n  width: 6px;\n  height: 6px;\n  border-right: 1.5px solid currentColor;\n  border-bottom: 1.5px solid currentColor;\n  transform: rotate(-45deg);\n  transition: transform 0.12s ease;\n  flex: none;\n}\n\n.anysearch-details[open] > .anysearch-details-summary::before {\n  transform: rotate(45deg);\n}\n\n.anysearch-details-summary:hover {\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-details-body {\n  display: flex;\n  flex-direction: column;\n  gap: 12px;\n  padding-top: 12px;\n}\n\n.anysearch-field {\n  display: flex;\n  flex-direction: column;\n  gap: 4px;\n  min-width: 0;\n}\n\n.anysearch-field-label {\n  font-size: 12px;\n  font-weight: 500;\n  line-height: 18px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-input {\n  box-sizing: border-box;\n  width: 100%;\n  height: 32px;\n  padding: 0 10px;\n  border-radius: var(--dsw-radius-md);\n  border: 0.5px solid var(--dsw-alias-border-l4);\n  background: var(--dsw-alias-bg-layer-1);\n  color: var(--dsw-alias-label-primary);\n  font: inherit;\n  font-size: 13px;\n  line-height: 20px;\n}\n\n.anysearch-input:focus {\n  outline: none;\n  border-color: var(--dsw-alias-state-business-primary);\n}\n\n.anysearch-input:disabled {\n  opacity: 0.6;\n  cursor: default;\n}\n\n.anysearch-diag-pre {\n  margin: 0;\n  padding: 10px;\n  border-radius: var(--dsw-radius-sm);\n  border: 0.5px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-layer-1);\n  font-family: var(--ds-font-family-code);\n  font-size: 11px;\n  line-height: 1.55;\n  color: var(--dsw-alias-label-secondary);\n  white-space: pre-wrap;\n  overflow-wrap: anywhere;\n}\n\n.anysearch-detail-badge {\n  display: inline-flex;\n  align-items: center;\n  gap: 5px;\n  padding: 1px 7px;\n  border-radius: var(--dsw-radius-sm);\n  border: 0.5px solid var(--dsw-alias-border-l3);\n  font-size: 11px;\n  line-height: 16px;\n  color: var(--dsw-alias-label-secondary);\n}\n\n.anysearch-detail-badge[data-tone="ok"] {\n  border-color: var(--dsw-alias-state-success-primary);\n  color: var(--dsw-alias-state-success-primary);\n}\n\n.anysearch-detail-badge[data-tone="warn"] {\n  border-color: var(--dsw-alias-state-warn-primary);\n  color: var(--dsw-alias-state-warn-primary);\n}\n\n.anysearch-update-banner {\n  display: flex;\n  flex-direction: column;\n  gap: 8px;\n  min-width: 0;\n  padding: 12px 14px;\n  border-radius: var(--dsw-radius-lg);\n  border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 6%, var(--dsw-alias-bg-layer-1));\n}\n\n.anysearch-update-banner[data-state="updated"] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 8%, var(--dsw-alias-bg-layer-1));\n}\n\n.anysearch-update-banner[data-state="error"] {\n  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 45%, transparent);\n  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, var(--dsw-alias-bg-layer-1));\n}\n\n.anysearch-update-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  gap: 10px 12px;\n  flex-wrap: wrap;\n  min-width: 0;\n}\n\n.anysearch-update-text {\n  flex: 1 1 220px;\n  min-width: 0;\n  display: flex;\n  flex-direction: column;\n  gap: 2px;\n}\n\n.anysearch-update-title {\n  margin: 0;\n  font-size: 13px;\n  font-weight: 600;\n  line-height: 18px;\n  color: var(--dsw-alias-label-primary);\n}\n\n.anysearch-update-actions {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex-wrap: wrap;\n  flex: none;\n}\n\n.anysearch-update-confirm-row {\n  display: flex;\n  align-items: center;\n  justify-content: flex-end;\n  gap: 8px;\n  flex-wrap: wrap;\n  padding-top: 8px;\n  border-top: 0.5px solid var(--dsw-alias-border-l2);\n}\n\n.anysearch-update-cmd {\n  display: block;\n  padding: 6px 10px;\n  border-radius: var(--dsw-radius-sm);\n  border: 0.5px solid var(--dsw-alias-border-l2);\n  background: var(--dsw-alias-bg-layer-1);\n  font-family: var(--ds-font-family-code);\n  font-size: 11px;\n  line-height: 1.5;\n  color: var(--dsw-alias-label-secondary);\n  overflow-wrap: anywhere;\n}\n\n@media (max-width: 440px) {\n  .anysearch-facts > div {\n    grid-template-columns: 1fr;\n    gap: 2px;\n  }\n}\n';

// src/client/helpers.ts
var CredentialsUnavailableError = class extends Error {
  constructor() {
    super("ctx.remote.credentials is unavailable in this deployment");
    this.name = "CredentialsUnavailableError";
  }
};
function tryRequirePrimitives() {
  try {
    const mod = require("@deepseek-ai/dsh-client-ui-primitives");
    if (mod === void 0 || mod.SettingsForm === void 0 || mod.SettingsSecretField === void 0 || mod.Button === void 0) {
      return void 0;
    }
    return mod;
  } catch {
    return void 0;
  }
}
function injectStyles() {
  const doc = globalThis.document;
  if (doc === void 0 || doc.head === void 0) return () => void 0;
  const existing = doc.getElementById?.(STYLE_ID);
  if (existing !== null && existing !== void 0) return () => void 0;
  const style = doc.createElement("style");
  style.id = STYLE_ID;
  style.setAttribute("data-anysearch", "client");
  style.textContent = styles_default;
  doc.head.appendChild(style);
  return () => {
    style.remove?.();
  };
}
function extractMessage(value, seen, depth) {
  if (value === void 0 || value === null) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value !== "object") return String(value);
  if (depth > 4 || seen.has(value)) return "";
  seen.add(value);
  if (Array.isArray(value)) {
    const parts = value.map((item) => extractMessage(item, seen, depth + 1)).filter((part) => part.length > 0);
    return parts.join("; ");
  }
  const record = value;
  const code = typeof record.code === "string" ? record.code.trim() : "";
  let body = "";
  for (const key of ["message", "diagnostic", "reason", "detail", "details", "error", "cause"]) {
    if (!(key in record)) continue;
    const candidate = extractMessage(record[key], seen, depth + 1);
    if (candidate.length > 0) {
      body = candidate;
      break;
    }
  }
  if (body.length === 0 && Array.isArray(record.platforms)) {
    const platforms = record.platforms.filter((item) => typeof item === "string" && item.trim().length > 0).map((item) => item.trim());
    if (platforms.length > 0) {
      body = platforms.join(", ");
    }
  }
  if (body.length > 0) {
    return code.length > 0 && !body.includes(code) ? `${code}: ${body}` : body;
  }
  return code;
}
function messageOf(error) {
  return extractMessage(error, /* @__PURE__ */ new Set(), 0);
}
function unwrap(result, method) {
  if (result === void 0 || result === null || result.ok === void 0 || result.ok === true) return result;
  throw new Error(messageOf(result.error) || `${method} was refused`);
}
function credentialsSeam(ctx) {
  const seam = ctx.remote === void 0 ? void 0 : ctx.remote.credentials;
  if (seam === void 0 || typeof seam.describe !== "function" || typeof seam.set !== "function" || typeof seam.unset !== "function") {
    throw new CredentialsUnavailableError();
  }
  return seam;
}
async function readCredential(ctx, ref) {
  const response = unwrap(await credentialsSeam(ctx).describe([ref]), "credentials.describe");
  const view = response === void 0 || response.value === void 0 ? void 0 : response.value[ref];
  return {
    configured: view !== void 0 && view.configured === true,
    writable: !(view !== void 0 && view.writable === false),
    ...view?.source === void 0 ? {} : { source: view.source }
  };
}
function isManagedSource(source) {
  return source === void 0 || source === "file";
}
function sourceLabel(source, t) {
  switch (source) {
    case "file":
      return t("sourceFile");
    case "env":
      return t("sourceEnv");
    case "user-env":
      return t("sourceUserEnv");
    case "project-env":
      return t("sourceProjectEnv");
    default:
      return source ?? "";
  }
}
function readLiveString(raw) {
  const value = typeof raw === "string" ? raw : raw !== null && typeof raw === "object" && typeof raw.get === "function" ? raw.get() : "";
  return typeof value === "string" ? value.trim() : "";
}
function credentialRefFromRecord(record) {
  const name = readLiveString(record?.apiKeyEnv);
  return name.length > 0 ? name : DEFAULT_API_KEY_REF;
}
function credentialRefOf(form) {
  return credentialRefFromRecord(form?.state?.value);
}
function layerHas(layer, field) {
  return layer !== null && typeof layer === "object" && field in layer;
}
function schemaDeclares(schema, field) {
  const seen = /* @__PURE__ */ new Set();
  const visit = (node) => {
    if (node === null || typeof node !== "object" || seen.has(node)) return false;
    seen.add(node);
    const record = node;
    for (const key of ["dict", "properties"]) {
      const map = record[key];
      if (map !== null && typeof map === "object" && field in map) return true;
    }
    for (const value of Object.values(record)) {
      if (value !== null && typeof value === "object" && visit(value)) return true;
    }
    return false;
  };
  return visit(schema);
}
function webEntryOf(forms) {
  const snapshot = forms.describe().getSnapshot();
  const rows = snapshot?.view?.namespaces ?? [];
  for (const row of rows) {
    if (layerHas(row.value, "searchProvider") || layerHas(row.value, "fetchProvider")) return row.ns;
  }
  for (const row of rows) {
    if (schemaDeclares(row.schema, "searchProvider")) return row.ns;
  }
  return void 0;
}
function pluginEntryOf(forms) {
  const snapshot = forms.describe().getSnapshot();
  const rows = snapshot?.view?.namespaces ?? [];
  for (const row of rows) {
    if (row.ns === ROW_ID) return row.ns;
  }
  for (const row of rows) {
    if (layerHas(row.value, "maxRenderedContentChars") || schemaDeclares(row.schema, "maxRenderedContentChars")) {
      return row.ns;
    }
  }
  return void 0;
}
function availableOfficialPresets(forms) {
  const snapshot = forms.describe().getSnapshot();
  const served = new Set((snapshot?.view?.namespaces ?? []).map((row) => row.ns));
  const presets = ["anysearch"];
  if (served.has("web-search-deepseek") || !served.has("web-deepseek-api")) {
    presets.push("deepseek-official");
  }
  if (served.has("web-deepseek-api")) {
    presets.push("deepseek-search-api");
  }
  return presets;
}
function fieldOf(layer, field) {
  const value = layer === void 0 ? void 0 : layer[field];
  return typeof value === "string" ? value : "";
}
function webSourceOf(snapshot) {
  const search = fieldOf(snapshot.value, "searchProvider");
  const fetchProvider = fieldOf(snapshot.value, "fetchProvider");
  const user = snapshot.user ?? {};
  const pointing = search === ANYSEARCH_PROVIDER && fetchProvider === ANYSEARCH_PROVIDER;
  let activePreset = "custom";
  if (pointing) {
    activePreset = "anysearch";
  } else if (search === PROVIDER_PRESETS.deepseekOfficial.searchProvider && fetchProvider === PROVIDER_PRESETS.deepseekOfficial.fetchProvider) {
    activePreset = "deepseek-official";
  } else if (search === PROVIDER_PRESETS.deepseekSearchApi.searchProvider && fetchProvider === PROVIDER_PRESETS.deepseekSearchApi.fetchProvider) {
    activePreset = "deepseek-search-api";
  }
  return {
    search,
    fetch: fetchProvider,
    overridden: user.searchProvider !== void 0 || user.fetchProvider !== void 0,
    pointing,
    activePreset
  };
}
function isAnySearchSubject(subject) {
  const pkg = subject?.pkg;
  return pkg === PACKAGE || typeof pkg === "object" && pkg !== null && pkg.name === PACKAGE;
}
var TARGET_ERROR_CODES = /* @__PURE__ */ new Set([
  "invalid_extract_url",
  "extract_target_blocked",
  "extract_content_too_large",
  "extract_unsupported_content",
  "extract_proxy_unavailable"
]);
function classifyRuntimeStatus(snapshot, t, now = Date.now()) {
  if (snapshot === void 0) {
    return {
      state: "error",
      isQuota: false,
      isAnonymousQuota: false,
      isCredentialFailure: false,
      failureLine: t("statusNoFailure")
    };
  }
  const failure = snapshot.lastFailure;
  const targetFailure = failure?.errorCode !== void 0 && TARGET_ERROR_CODES.has(failure.errorCode);
  const credentialFailure = failure !== void 0 && (failure.httpStatus === 401 || failure.httpStatus === 403 && !targetFailure || failure.kind === "credential");
  const quotaFailure = failure !== void 0 && failure.httpStatus === 402;
  const isAnonymousQuota = quotaFailure && failure?.authentication === "anonymous";
  const coolingDown = !snapshot.available && (snapshot.unavailableUntil === void 0 || now < snapshot.unavailableUntil);
  const state = !snapshot.available ? credentialFailure || coolingDown ? "cooldown" : "error" : quotaFailure ? "quota" : credentialFailure ? "retry" : failure !== void 0 && failure.httpStatus === void 0 ? "retry" : "ok";
  const failureLine = failure === void 0 ? t("statusNoFailure") : `${t("statusLastFailure")}: ${formatFailureSummary(failure, t)}`;
  const quotaHint = quotaFailure ? isAnonymousQuota ? t("statusQuotaAnonymousHint") : t("statusQuotaCredentialHint") : void 0;
  return {
    state,
    isQuota: quotaFailure,
    isAnonymousQuota,
    isCredentialFailure: credentialFailure,
    failureLine,
    quotaHint
  };
}
function formatFailureSummary(failure, t) {
  const parts = [];
  if (failure.httpStatus !== void 0) {
    parts.push(`HTTP ${failure.httpStatus}`);
  } else if (failure.kind !== void 0) {
    switch (failure.kind) {
      case "timeout":
        parts.push(t("statusFailureTimeout"));
        break;
      case "network":
        parts.push(t("statusFailureNetwork"));
        break;
      case "credential":
        parts.push(t("statusFailureCredential"));
        break;
      case "invalid_response":
        parts.push(t("statusFailureInvalidResponse"));
        break;
      default:
        parts.push(failure.kind);
    }
  }
  if (failure.authentication !== void 0) parts.push(failure.authentication);
  if (failure.errorCode !== void 0 && failure.errorCode !== "") parts.push(failure.errorCode);
  if (failure.requestId !== void 0 && failure.requestId !== "") parts.push(`request_id ${failure.requestId}`);
  if (failure.retryAfter !== void 0 && failure.retryAfter !== "") parts.push(`retry-after ${failure.retryAfter}`);
  if (failure.httpStatus === void 0 && failure.message !== void 0 && failure.message !== "") {
    parts.push(failure.message);
  }
  return parts.join(" · ");
}
function formatDiagnosticsText(params) {
  const lines = [
    `package: ${PACKAGE}`,
    `credential_ref: ${params.ref}`,
    `credential_configured: ${params.credentialConfigured}`,
    `credential_source: ${params.credentialSource ?? (params.credentialConfigured ? "file" : "none")}`,
    `base_url: ${params.baseURL || params.snapshot?.baseURL || DEFAULT_BASE_URL}`
  ];
  if (params.maxRenderedContentChars !== void 0) {
    lines.push(`max_rendered_content_chars: ${params.maxRenderedContentChars}`);
  }
  if (params.webSearchProvider !== void 0 || params.webFetchProvider !== void 0) {
    lines.push(`native_web_search: ${params.webSearchProvider || "(unset)"}`);
    lines.push(`native_web_fetch: ${params.webFetchProvider || "(unset)"}`);
  }
  if (params.snapshot !== void 0) {
    lines.push(`runtime_available: ${params.snapshot.available}`);
    if (params.snapshot.unavailableReason !== void 0) {
      lines.push(`unavailable_reason: ${params.snapshot.unavailableReason}`);
    }
    if (params.snapshot.unavailableUntil !== void 0) {
      lines.push(`cooldown_until: ${new Date(params.snapshot.unavailableUntil).toISOString()}`);
    }
    if (params.snapshot.lastFailure !== void 0) {
      const f = params.snapshot.lastFailure;
      lines.push(
        `last_failure: op=${f.operation}` + (f.httpStatus !== void 0 ? ` status=${f.httpStatus}` : "") + (f.kind !== void 0 ? ` kind=${f.kind}` : "") + (f.authentication !== void 0 ? ` auth=${f.authentication}` : "") + (f.errorCode !== void 0 ? ` code=${f.errorCode}` : "") + (f.requestId !== void 0 ? ` request_id=${f.requestId}` : "") + (f.retryAfter !== void 0 ? ` retry_after=${f.retryAfter}` : "")
      );
    } else {
      lines.push("last_failure: none");
    }
    lines.push(`checked_at: ${new Date(params.snapshot.checkedAt).toISOString()}`);
  }
  return lines.join("\n");
}
async function copyToClipboard(text, primitives) {
  try {
    if (typeof primitives?.writeClipboard === "function") {
      const result = await primitives.writeClipboard(text);
      if (result !== false) return true;
    }
    const nav = globalThis.navigator;
    if (typeof nav?.clipboard?.writeText === "function") {
      await nav.clipboard.writeText(text);
      return true;
    }
  } catch {
    return false;
  }
  return false;
}
function formatCheckedAt(checkedAt, primitives, t, now = Date.now()) {
  if (!Number.isFinite(checkedAt)) return void 0;
  let bucket;
  if (typeof primitives?.relativeTime === "function") {
    const raw = primitives.relativeTime(checkedAt, now);
    if (typeof raw === "string" && raw.length > 0) {
      return t("statusCheckedAt", { time: raw });
    }
    if (raw !== null && typeof raw === "object" && typeof raw.unit === "string") {
      bucket = raw;
    }
  }
  if (bucket === void 0) {
    const elapsed = Math.max(0, now - checkedAt);
    if (elapsed < 6e4) bucket = { unit: "now", n: 0 };
    else if (elapsed < 36e5) bucket = { unit: "minutes", n: Math.floor(elapsed / 6e4) };
    else if (elapsed < 864e5) bucket = { unit: "hours", n: Math.floor(elapsed / 36e5) };
    else if (elapsed < 30 * 864e5) bucket = { unit: "days", n: Math.floor(elapsed / 864e5) };
    else if (elapsed < 365 * 864e5) bucket = { unit: "months", n: Math.floor(elapsed / (30 * 864e5)) };
    else bucket = { unit: "years", n: Math.floor(elapsed / (365 * 864e5)) };
  }
  const n = typeof bucket.n === "number" && Number.isFinite(bucket.n) ? Math.max(1, Math.floor(bucket.n)) : 1;
  let relative;
  switch (bucket.unit) {
    case "now":
      relative = t("timeNow");
      break;
    case "minutes":
      relative = t("timeMinutes", { n: String(n) });
      break;
    case "hours":
      relative = t("timeHours", { n: String(n) });
      break;
    case "days":
      relative = t("timeDays", { n: String(n) });
      break;
    case "months":
      relative = t("timeMonths", { n: String(n) });
      break;
    case "years":
      relative = t("timeYears", { n: String(n) });
      break;
    default:
      relative = t("timeNow");
      break;
  }
  return t("statusCheckedAt", { time: relative });
}
function compareStableSemver(a, b) {
  const parse = (raw) => {
    const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(raw.trim());
    if (match === null) return void 0;
    const major = Number(match[1]);
    const minor = Number(match[2]);
    const patch = Number(match[3]);
    if (!Number.isSafeInteger(major) || !Number.isSafeInteger(minor) || !Number.isSafeInteger(patch)) {
      return void 0;
    }
    return [major, minor, patch];
  };
  const pa = parse(a);
  const pb = parse(b);
  if (pa === void 0 || pb === void 0) return void 0;
  for (let i = 0; i < 3; i += 1) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}
function pickUpgradableVersion(versions, installed) {
  const eligible = versions.filter((entry) => {
    if (entry.bundle === false) return false;
    if (entry.incompatible !== void 0) return false;
    if (entry.deprecated !== void 0 && entry.deprecated !== "") return false;
    if (entry.prerelease === true) return false;
    const cmp = compareStableSemver(entry.version, installed);
    return cmp !== void 0 && cmp > 0;
  });
  if (eligible.length === 0) return void 0;
  const latestTagged = eligible.find((entry) => Array.isArray(entry.tags) && entry.tags.includes("latest"));
  if (latestTagged !== void 0) return latestTagged;
  return eligible.reduce((best, candidate) => {
    const cmp = compareStableSemver(candidate.version, best.version);
    return cmp !== void 0 && cmp > 0 ? candidate : best;
  });
}
var ABSENT_SNAPSHOT = Object.freeze({ status: "absent" });
var LOADING_SNAPSHOT = Object.freeze({ status: "loading" });

// src/client/hooks.ts
function useDynamicConfigForms(getConfigForms, subscribeConfigForms) {
  const subscribe = React.useCallback(
    (listener) => subscribeConfigForms === void 0 ? () => void 0 : subscribeConfigForms(listener),
    [subscribeConfigForms]
  );
  const getSnapshot = React.useCallback(
    () => getConfigForms?.(),
    [getConfigForms]
  );
  return React.useSyncExternalStore(subscribe, getSnapshot);
}
function useConfigEntrySnapshot(forms, resolveEntry, active = true) {
  React.useEffect(() => {
    if (!active || forms === void 0) return;
    void forms.describe().ensure();
  }, [active, forms]);
  const subscribe = React.useCallback(
    (listener) => {
      if (!active || forms === void 0) return () => void 0;
      const mirror = forms.describe();
      let currentEntry;
      let offForm;
      const syncFormSubscription = () => {
        const nextEntry = resolveEntry(forms);
        if (nextEntry === currentEntry) return;
        offForm?.();
        offForm = void 0;
        currentEntry = nextEntry;
        if (nextEntry !== void 0) {
          offForm = forms.get(nextEntry).subscribe(listener);
        }
      };
      syncFormSubscription();
      const offMirror = mirror.subscribe(() => {
        syncFormSubscription();
        listener();
      });
      return () => {
        offMirror();
        offForm?.();
      };
    },
    [active, forms, resolveEntry]
  );
  const getSnapshot = React.useCallback(() => {
    if (!active || forms === void 0) return ABSENT_SNAPSHOT;
    const state = forms.describe().getSnapshot();
    if (state.view === void 0) {
      return state.status === "error" ? ABSENT_SNAPSHOT : LOADING_SNAPSHOT;
    }
    const entry = resolveEntry(forms);
    return entry === void 0 ? ABSENT_SNAPSHOT : forms.get(entry).getSnapshot();
  }, [active, forms, resolveEntry]);
  const snapshot = React.useSyncExternalStore(subscribe, getSnapshot);
  const entryId = active && forms !== void 0 ? resolveEntry(forms) : void 0;
  return { entryId, snapshot };
}
function useEffectiveApiKeyRef(fixedRef, form, forms) {
  const shouldReadFromConfigForms = form === void 0 && forms !== void 0;
  const { snapshot } = useConfigEntrySnapshot(forms, pluginEntryOf, shouldReadFromConfigForms);
  if (form !== void 0) return credentialRefOf(form);
  if (shouldReadFromConfigForms && snapshot.value !== void 0) {
    return credentialRefFromRecord(snapshot.value);
  }
  return fixedRef ?? DEFAULT_API_KEY_REF;
}
function useRuntimeStatus(options) {
  const { loadStatus, verifyConnection, isStatusReady, isVerifyReady, subscribeStatusRemote, enabled } = options;
  const [remoteRevision, setRemoteRevision] = React.useState(0);
  const [runtime, setRuntime] = React.useState({
    loaded: false,
    loading: false,
    error: "",
    value: void 0
  });
  const [verify, setVerify] = React.useState({
    running: false,
    result: void 0,
    error: ""
  });
  const [remainingSeconds, setRemainingSeconds] = React.useState(0);
  const alive = React.useRef(true);
  const runtimeToken = React.useRef(0);
  const verifyToken = React.useRef(0);
  const statusReady = loadStatus !== void 0 && (isStatusReady === void 0 || isStatusReady());
  const verifyReady = verifyConnection !== void 0 && (isVerifyReady === void 0 || isVerifyReady());
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  React.useEffect(() => {
    if (subscribeStatusRemote === void 0) return;
    return subscribeStatusRemote(() => {
      setRemoteRevision((prev) => prev + 1);
    });
  }, [subscribeStatusRemote]);
  const refresh = React.useCallback(async () => {
    if (!statusReady || loadStatus === void 0) return;
    const token = ++runtimeToken.current;
    setRuntime((prev) => ({ loaded: prev.loaded, loading: true, error: "", value: prev.value }));
    try {
      const value = await loadStatus();
      if (!alive.current || token !== runtimeToken.current) return;
      setRuntime({ loaded: true, loading: false, error: "", value });
    } catch (error) {
      if (!alive.current || token !== runtimeToken.current) return;
      setRuntime({ loaded: true, loading: false, error: messageOf(error), value: void 0 });
    }
  }, [loadStatus, statusReady]);
  React.useEffect(() => {
    if (!enabled || !statusReady || loadStatus === void 0) return;
    let cancelled = false;
    const token = ++runtimeToken.current;
    setRuntime((prev) => ({ loaded: prev.loaded, loading: true, error: "", value: prev.value }));
    void loadStatus().then(
      (value) => {
        if (cancelled || !alive.current || token !== runtimeToken.current) return;
        setRuntime({ loaded: true, loading: false, error: "", value });
      },
      (error) => {
        if (cancelled || !alive.current || token !== runtimeToken.current) return;
        setRuntime({ loaded: true, loading: false, error: messageOf(error), value: void 0 });
      }
    );
    return () => {
      cancelled = true;
    };
  }, [enabled, loadStatus, statusReady, remoteRevision]);
  const unavailableUntil = runtime.value?.unavailableUntil;
  React.useEffect(() => {
    if (!enabled || unavailableUntil === void 0) {
      setRemainingSeconds(0);
      return;
    }
    const computeRemaining = () => Math.max(0, Math.ceil((unavailableUntil - Date.now()) / 1e3));
    const initial = computeRemaining();
    setRemainingSeconds(initial);
    if (initial <= 0) return;
    const timer = setInterval(() => {
      const next = computeRemaining();
      setRemainingSeconds(next);
      if (next <= 0) {
        clearInterval(timer);
        void refresh();
      }
    }, 1e3);
    return () => {
      clearInterval(timer);
    };
  }, [enabled, unavailableUntil, refresh]);
  const runVerify = React.useMemo(() => {
    if (!verifyReady || verifyConnection === void 0) return void 0;
    return async () => {
      const token = ++verifyToken.current;
      setVerify({ running: true, result: void 0, error: "" });
      try {
        const result = await verifyConnection();
        if (!alive.current || token !== verifyToken.current) return;
        setVerify({ running: false, result, error: "" });
        await refresh();
      } catch (error) {
        if (!alive.current || token !== verifyToken.current) return;
        setVerify({ running: false, result: void 0, error: messageOf(error) });
      }
    };
  }, [verifyReady, verifyConnection, refresh]);
  return {
    runtime,
    verify,
    remainingSeconds,
    refresh,
    runVerify,
    available: statusReady
  };
}
function usePluginUpdate(options) {
  const { checkPluginUpdate, applyPluginUpdate, subscribePluginManager, enabled } = options;
  const [pmRevision, setPmRevision] = React.useState(0);
  const [info, setInfo] = React.useState(void 0);
  const [phase, setPhase] = React.useState("idle");
  const [updatedVersion, setUpdatedVersion] = React.useState("");
  const [error, setError] = React.useState("");
  const alive = React.useRef(true);
  const updatedRef = React.useRef(false);
  const applyingRef = React.useRef(false);
  const infoRef = React.useRef(void 0);
  infoRef.current = info;
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  React.useEffect(() => {
    if (subscribePluginManager === void 0) return;
    return subscribePluginManager(() => {
      setPmRevision((prev) => prev + 1);
    });
  }, [subscribePluginManager]);
  React.useEffect(() => {
    if (!enabled || checkPluginUpdate === void 0 || updatedRef.current) return;
    let cancelled = false;
    void checkPluginUpdate().then(
      (next) => {
        if (cancelled || !alive.current || updatedRef.current) return;
        setInfo(next);
      },
      () => {
      }
    );
    return () => {
      cancelled = true;
    };
  }, [checkPluginUpdate, enabled, pmRevision]);
  const requestConfirm = React.useCallback(() => {
    if (applyingRef.current) return;
    setError("");
    setPhase("confirming");
  }, []);
  const cancelConfirm = React.useCallback(() => {
    if (applyingRef.current) return;
    setError("");
    setPhase("idle");
  }, []);
  const confirmUpdate = React.useCallback(async () => {
    const current = infoRef.current;
    if (applyingRef.current || applyPluginUpdate === void 0 || current?.status !== "available") return;
    applyingRef.current = true;
    setPhase("updating");
    setError("");
    try {
      const result = await applyPluginUpdate(current.latestVersion, current.registry);
      if (!alive.current) return;
      if (result.ok) {
        updatedRef.current = true;
        setUpdatedVersion(result.version);
        setPhase("updated");
        return;
      }
      if (result.cancelled) {
        setPhase("idle");
        return;
      }
      setPhase("failed");
      setError(result.error ?? "Unknown error");
    } catch (err) {
      if (!alive.current) return;
      setPhase("failed");
      setError(messageOf(err) || "Unknown error");
    } finally {
      applyingRef.current = false;
    }
  }, [applyPluginUpdate]);
  return {
    info,
    phase,
    updatedVersion,
    error,
    requestConfirm,
    cancelConfirm,
    confirmUpdate
  };
}

// src/client/validators.ts
var LEGAL_API_KEY = /^[\x21-\x7E]+$/;
var ENV_LINE = /^[A-Z][A-Z0-9_]*=[^=]/;
var BEARER_PREFIX = /^bearer\s+/i;
function isWrappedInQuotes(value) {
  const first = value[0];
  if (first !== '"' && first !== "'" && first !== "`") return false;
  return value.length > 1 && value.endsWith(first);
}
function validateApiKeyDraft(draft, activeRef) {
  if (draft.length === 0) return void 0;
  const trimmed = draft.trim();
  if (trimmed.length === 0) return "keyBlank";
  if (BEARER_PREFIX.test(trimmed)) return "keyBearerPrefix";
  if (ENV_LINE.test(trimmed)) return "keyEnvLine";
  if (isWrappedInQuotes(trimmed)) return "keyQuoted";
  if (trimmed === activeRef.trim() || API_KEY_PLACEHOLDERS.has(trimmed)) return "keyPlaceholder";
  if (!LEGAL_API_KEY.test(trimmed)) return "keyIllegalCharacters";
  return void 0;
}
function validateBaseUrlDraft(draft) {
  const trimmed = draft.trim();
  if (trimmed.length === 0) return void 0;
  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return "advancedBaseUrlInvalid";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "advancedBaseUrlProtocol";
  }
  if (parsed.username.length > 0 || parsed.password.length > 0) {
    return "advancedBaseUrlCredentials";
  }
  return void 0;
}
function validateMaxCharsDraft(draft) {
  const trimmed = draft.trim();
  if (trimmed.length === 0) return void 0;
  if (!/^\d+$/.test(trimmed)) return "advancedMaxCharsInvalid";
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1) return "advancedMaxCharsInvalid";
  return void 0;
}

// src/client/components/PluginUpdateBanner.tsx
function PluginUpdateBanner(props) {
  const {
    t,
    primitives,
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager,
    enabled = true
  } = props;
  const ctrl = usePluginUpdate({
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager,
    enabled
  });
  const [copyState, setCopyState] = React.useState("idle");
  const handleCopyCommand = React.useCallback(async () => {
    const ok = await copyToClipboard(UPDATE_COMMAND, primitives);
    setCopyState(ok ? "copied" : "failed");
  }, [primitives]);
  if (ctrl.phase === "updated") {
    return /* @__PURE__ */ React.createElement(
      "div",
      {
        className: "anysearch-update-banner",
        "data-state": "updated",
        role: "status",
        "aria-label": t("updateBannerLabel")
      },
      /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-head" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-text" }, /* @__PURE__ */ React.createElement("p", { className: "anysearch-update-title" }, t("updateSucceededRestart", { version: ctrl.updatedVersion }))))
    );
  }
  if (ctrl.info?.status !== "available") {
    return null;
  }
  const { latestVersion, currentVersion, canAutoUpdate } = ctrl.info;
  const Button = primitives?.Button;
  const supportsAutoUpdate = canAutoUpdate && applyPluginUpdate !== void 0;
  const isBusy = ctrl.phase === "updating";
  const copyLabel = copyState === "copied" ? t("updateCommandCopied") : t("updateCopyCommand");
  const renderPrimaryButton = (label, onClick, disabled = false) => Button !== void 0 ? React.createElement(
    Button,
    {
      key: label,
      variant: "primary",
      size: "sm",
      disabled,
      onClick
    },
    label
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled,
      onClick
    },
    label
  );
  const renderCopyButton = (asTextAction) => !asTextAction && Button !== void 0 ? React.createElement(
    Button,
    {
      key: "copy-update-cmd",
      variant: "outline",
      size: "sm",
      onClick: () => {
        void handleCopyCommand();
      }
    },
    copyLabel
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      onClick: () => {
        void handleCopyCommand();
      }
    },
    copyLabel
  );
  const inConfirmOrUpdating = supportsAutoUpdate && (ctrl.phase === "confirming" || ctrl.phase === "updating");
  return /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "anysearch-update-banner",
      "data-state": ctrl.phase === "failed" ? "error" : "available",
      role: "status",
      "aria-label": t("updateBannerLabel")
    },
    /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-head" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-text" }, /* @__PURE__ */ React.createElement("p", { className: "anysearch-update-title" }, t("updateAvailableTitle", { version: latestVersion })), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("updateAvailableHint", { current: currentVersion }))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-actions" }, supportsAutoUpdate ? ctrl.phase === "failed" ? /* @__PURE__ */ React.createElement(React.Fragment, null, renderPrimaryButton(t("updateRetry"), (event) => {
      if (event?.detail !== void 0 && event.detail >= 2) return;
      void ctrl.confirmUpdate();
    }, isBusy), renderCopyButton(true)) : /* @__PURE__ */ React.createElement(React.Fragment, null, renderPrimaryButton(
      t("updateAction"),
      () => {
        ctrl.requestConfirm();
      },
      inConfirmOrUpdating
    ), renderCopyButton(true)) : renderCopyButton(false))),
    inConfirmOrUpdating && /* @__PURE__ */ React.createElement("div", { className: "anysearch-update-confirm-row", role: "group", "aria-label": t("updateBannerLabel") }, renderPrimaryButton(
      isBusy ? t("updating") : t("updateConfirm", { version: latestVersion }),
      (event) => {
        if (event?.detail !== void 0 && event.detail >= 2) return;
        void ctrl.confirmUpdate();
      },
      isBusy
    ), /* @__PURE__ */ React.createElement(
      "button",
      {
        type: "button",
        className: "anysearch-text-button",
        disabled: isBusy,
        onClick: ctrl.cancelConfirm
      },
      t("updateCancel")
    )),
    (!supportsAutoUpdate || ctrl.phase === "failed") && /* @__PURE__ */ React.createElement("code", { className: "anysearch-update-cmd" }, UPDATE_COMMAND),
    ctrl.phase === "failed" && ctrl.error !== "" && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, `${t("updateFailedPrefix")}${ctrl.error}`),
    copyState === "failed" && /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-error" }, t("diagnosticsCopyFailed"))
  );
}

// src/client/components/RuntimeStatusCard.tsx
function formatVerifyMessage(result, t) {
  if (result.ok) {
    const key = result.authentication === "credential" ? "verifyOkCredential" : "verifyOkAnonymous";
    return t(key, {
      latencyMs: String(result.latencyMs),
      domains: String(result.domainCount ?? 0)
    });
  }
  if (result.httpStatus === 401 || result.httpStatus === 403) {
    return `${t("verifyFailedPrefix")}${t("verifyFailedAuth", { status: String(result.httpStatus) })}`;
  }
  if (result.httpStatus === 402) {
    return `${t("verifyFailedPrefix")}${t("verifyFailedQuota")}`;
  }
  const detail = result.httpStatus !== void 0 ? `HTTP ${result.httpStatus}${result.errorCode ? ` (${result.errorCode})` : ""}` : result.message ?? "unknown error";
  return `${t("verifyFailedPrefix")}${t("verifyFailedNetwork", { detail })}`;
}
function RuntimeStatusCard(props) {
  const { t, primitives, runtime, verify, remainingSeconds, onRefresh, onVerify } = props;
  const Button = primitives?.Button;
  const StateDot = primitives?.StateDot;
  const snapshot = runtime.value;
  const classified = classifyRuntimeStatus(snapshot, t);
  const runtimeLabel = classified.state === "quota" ? classified.isAnonymousQuota ? t("statusQuotaAnonymous") : t("statusQuotaCredential") : classified.state === "cooldown" ? remainingSeconds > 0 ? t("statusCoolingCountdown", { seconds: String(remainingSeconds) }) : t("statusCooling") : classified.state === "retry" ? t("statusRetry") : classified.state === "ok" ? t("statusAvailable") : t("statusUnavailable");
  const checkedText = snapshot !== void 0 ? formatCheckedAt(snapshot.checkedAt, primitives, t) : void 0;
  const dotElement = StateDot !== void 0 ? React.createElement(StateDot, {
    state: classified.state === "ok" ? "done" : classified.state === "error" ? "error" : "warning",
    "data-state": classified.state
  }) : /* @__PURE__ */ React.createElement("span", { className: "anysearch-status-dot", "data-state": classified.state });
  return /* @__PURE__ */ React.createElement("section", { className: "anysearch-card", "aria-label": t("statusTitle") }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-head" }, /* @__PURE__ */ React.createElement("h3", { className: "anysearch-status-title" }, t("statusTitle")), /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-action" }, onVerify !== void 0 && (Button !== void 0 ? React.createElement(
    Button,
    {
      key: "verify",
      variant: "outline",
      size: "sm",
      disabled: verify.running,
      onClick: onVerify
    },
    verify.running ? t("verifyRunning") : t("verifyAction")
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: verify.running,
      onClick: onVerify
    },
    verify.running ? t("verifyRunning") : t("verifyAction")
  )), Button !== void 0 ? React.createElement(
    Button,
    {
      key: "refresh",
      variant: "ghost",
      size: "sm",
      disabled: runtime.loading,
      onClick: onRefresh
    },
    runtime.loading ? t("statusLoading") : t("statusRefresh")
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: runtime.loading,
      onClick: onRefresh
    },
    runtime.loading ? t("statusLoading") : t("statusRefresh")
  ))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-body" }, runtime.error !== "" ? /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, `${t("statusFailed")}${runtime.error}`) : runtime.loaded && snapshot !== void 0 ? /* @__PURE__ */ React.createElement("div", { className: "anysearch-page" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-row" }, dotElement, /* @__PURE__ */ React.createElement("span", { className: "anysearch-status-label" }, runtimeLabel), checkedText !== void 0 && /* @__PURE__ */ React.createElement("span", { className: "anysearch-note" }, checkedText)), verify.error !== "" && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, `${t("verifyFailedPrefix")}${verify.error}`), verify.result !== void 0 && /* @__PURE__ */ React.createElement(
    "p",
    {
      role: "status",
      className: verify.result.ok ? "anysearch-success" : "anysearch-error"
    },
    formatVerifyMessage(verify.result, t)
  ), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, classified.failureLine), classified.isAnonymousQuota ? /* @__PURE__ */ React.createElement("div", { className: "anysearch-cta-banner", role: "status" }, /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, classified.quotaHint), /* @__PURE__ */ React.createElement(
    "a",
    {
      className: "anysearch-cta-link",
      href: API_KEYS_URL,
      target: "_blank",
      rel: "noreferrer noopener"
    },
    t("apiKeySignupCta")
  )) : classified.quotaHint !== void 0 ? /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, classified.quotaHint) : null, snapshot.unavailableReason !== void 0 && /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, `${t("statusReason")}${snapshot.unavailableReason}`), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("statusHint"))) : /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("statusLoading"))));
}

// src/client/components/ApiKeyCard.tsx
function SecretFieldWithPlaceholder({
  SecretField,
  text,
  placeholder,
  fieldProps
}) {
  const wrap = React.useRef(null);
  React.useEffect(() => {
    const input = wrap.current?.querySelector("input");
    if (input !== null && input !== void 0) {
      input.placeholder = text === "" ? placeholder : "";
    }
  }, [placeholder, text]);
  return /* @__PURE__ */ React.createElement("div", { ref: wrap, className: "anysearch-secret-wrap" }, React.createElement(SecretField, fieldProps));
}
function noticeOf(loaded, phase, failure, t) {
  if (loaded && phase === "saved") return t("saved");
  if (loaded && phase === "cleared") return t("cleared");
  return phase === "failed" ? failure : "";
}
function ApiKeyCard(props) {
  const { t, primitives } = props;
  const fieldId = React.useId();
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms);
  const ref = useEffectiveApiKeyRef(props.fixedRef, props.form, forms);
  const [draft, setDraft] = React.useState({ ref, text: "" });
  const [credential, setCredential] = React.useState({ loaded: false, configured: false, writable: true, error: "", source: void 0 });
  const [phase, setPhase] = React.useState("idle");
  const [failure, setFailure] = React.useState("");
  const [confirming, setConfirming] = React.useState(false);
  const alive = React.useRef(true);
  const inForce = React.useRef(ref);
  const readToken = React.useRef(0);
  const showInlineRuntime = props.view === "page" && props.hideRuntimeCard !== true;
  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    verifyConnection: props.verifyConnection,
    isStatusReady: props.isStatusReady,
    isVerifyReady: props.isVerifyReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: showInlineRuntime
  });
  React.useEffect(() => {
    inForce.current = ref;
    setCredential({ loaded: false, configured: false, writable: true, error: "", source: void 0 });
    setPhase("idle");
    setFailure("");
    setConfirming(false);
  }, [ref]);
  React.useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const load = React.useCallback(
    async (stillWanted) => {
      const token = ++readToken.current;
      try {
        const next = await props.describe(ref);
        if (!alive.current || !stillWanted() || token !== readToken.current) return;
        setCredential({
          loaded: true,
          configured: next.configured,
          writable: next.writable,
          error: "",
          source: next.source
        });
      } catch (error) {
        if (!alive.current || !stillWanted() || token !== readToken.current) return;
        const missingSeam = error instanceof CredentialsUnavailableError;
        setCredential({
          loaded: false,
          configured: false,
          writable: true,
          error: missingSeam ? t("unavailable") : messageOf(error),
          source: void 0
        });
      }
    },
    [props.describe, ref, t]
  );
  React.useEffect(() => {
    if (props.view !== "page") return;
    let cancelled = false;
    void load(() => !cancelled);
    return () => {
      cancelled = true;
    };
  }, [load, props.view]);
  React.useEffect(() => {
    if (props.view !== "page" || props.subscribeCredentialChanges === void 0) return;
    return props.subscribeCredentialChanges((changedRef) => {
      if (changedRef !== inForce.current) return;
      void load(() => inForce.current === ref);
      if (showInlineRuntime) {
        void statusCtrl.refresh();
      }
      props.onCredentialMutated?.();
    });
  }, [load, props.onCredentialMutated, props.subscribeCredentialChanges, props.view, ref, showInlineRuntime, statusCtrl.refresh]);
  const failureCopy = React.useCallback(
    (error, kind) => {
      if (error instanceof CredentialsUnavailableError) return t("unavailable");
      const message = messageOf(error);
      return kind === "clear" ? `${t("clearFailed")}${message}` : message;
    },
    [t]
  );
  const settle = React.useCallback(
    async (run, kind) => {
      setPhase(kind === "save" ? "saving" : "clearing");
      setFailure("");
      try {
        await run();
        if (!alive.current || inForce.current !== ref) return;
        setDraft({ ref, text: "" });
        setConfirming(false);
        setPhase(kind === "save" ? "saved" : "cleared");
        await load(() => inForce.current === ref);
        if (showInlineRuntime) {
          void statusCtrl.refresh();
        }
        props.onCredentialMutated?.();
      } catch (error) {
        if (!alive.current || inForce.current !== ref) return;
        setPhase("failed");
        setFailure(failureCopy(error, kind));
      }
    },
    [failureCopy, load, props.onCredentialMutated, ref, showInlineRuntime, statusCtrl.refresh]
  );
  if (props.view === "summary") return t("summary");
  if (primitives === void 0) {
    return /* @__PURE__ */ React.createElement("p", { role: "status", style: { margin: "0", fontSize: "13px", lineHeight: "20px" } }, t("uiUnavailable"));
  }
  const SettingsSecretField = primitives.SettingsSecretField;
  const Button = primitives.Button;
  const staged = draft.ref === ref ? draft.text : "";
  const validationErrorKey = validateApiKeyDraft(staged, ref);
  const busy = phase === "saving" || phase === "clearing";
  const ambient = credential.loaded && credential.configured && !isManagedSource(credential.source);
  const stateLabel = credential.configured ? ambient ? t("keyEnv") : t("keySet") : t("keyUnset");
  const keyHint = ambient ? t("apiKeyEnvHint", { source: sourceLabel(credential.source, t), ref }) : credential.configured ? t("apiKeyHint", { ref }) : t("apiKeyHintUnset", { ref });
  const keyPlaceholder = ambient ? t("apiKeyPlaceholderEnv") : credential.configured ? t("apiKeyPlaceholderConfigured") : t("apiKeyPlaceholderMissing");
  const dirty = staged.trim().length > 0;
  const blocked = !dirty || validationErrorKey !== void 0 || busy;
  const showForm = credential.loaded || credential.error !== "";
  const notice = phase === "cleared" && ambient ? t("clearedAmbient", { source: sourceLabel(credential.source, t) }) : noticeOf(credential.loaded, phase, failure, t);
  const canClear = credential.configured && credential.writable && !ambient;
  const showUpdateBanner = props.view === "page" && props.hideUpdateBanner !== true;
  return /* @__PURE__ */ React.createElement("div", { className: "anysearch-page" }, showUpdateBanner && /* @__PURE__ */ React.createElement(
    PluginUpdateBanner,
    {
      t,
      primitives,
      checkPluginUpdate: props.checkPluginUpdate,
      applyPluginUpdate: props.applyPluginUpdate,
      subscribePluginManager: props.subscribePluginManager
    }
  ), /* @__PURE__ */ React.createElement("section", { className: "anysearch-card" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-head" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-text" }, /* @__PURE__ */ React.createElement("h4", { className: "anysearch-card-title" }, t("credentialGroup")), /* @__PURE__ */ React.createElement("p", { className: "anysearch-hint" }, t("summary")))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-body" }, !credential.loaded && /* @__PURE__ */ React.createElement(
    "p",
    {
      role: "status",
      className: credential.error === "" ? "anysearch-note" : "anysearch-error"
    },
    credential.error === "" ? t("loading") : `${t("loadFailed")} ${credential.error}`
  ), showForm && /* @__PURE__ */ React.createElement(
    SecretFieldWithPlaceholder,
    {
      SecretField: SettingsSecretField,
      text: staged,
      placeholder: keyPlaceholder,
      fieldProps: {
        id: fieldId,
        label: t("apiKey"),
        hint: keyHint,
        disabled: !credential.writable || busy,
        text: staged,
        configured: credential.configured,
        stateLabel,
        onEdit: (text) => {
          setDraft({ ref, text });
          if (!busy) {
            setPhase("idle");
            setFailure("");
          }
        }
      }
    }
  ), showForm && validationErrorKey !== void 0 && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, t(validationErrorKey)), showForm && !credential.writable && /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-note" }, t("readOnly")), showForm && /* @__PURE__ */ React.createElement("div", { className: "anysearch-actions-row" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-actions" }, React.createElement(
    Button,
    {
      key: "save",
      variant: "primary",
      size: "sm",
      disabled: blocked,
      onClick: () => {
        if (blocked) return;
        void settle(() => props.setKey(ref, staged.trim()), "save");
      }
    },
    busy ? t("saving") : t("save")
  ), canClear && (confirming ? /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      "data-tone": "error",
      disabled: busy,
      onClick: () => {
        void settle(() => props.clearKey(ref), "clear");
      }
    },
    t("clearConfirm")
  ), /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: busy,
      onClick: () => {
        setConfirming(false);
      }
    },
    t("clearCancel")
  )) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: busy,
      onClick: () => {
        setConfirming(true);
        setPhase("idle");
        setFailure("");
      }
    },
    t("clear")
  ))), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note anysearch-key-help" }, `${t("apiKeyGetHint")} `, /* @__PURE__ */ React.createElement(
    "a",
    {
      className: "anysearch-link",
      href: API_KEYS_URL,
      target: "_blank",
      rel: "noreferrer noopener"
    },
    t("apiKeyGet")
  ))), notice !== "" && /* @__PURE__ */ React.createElement(
    "p",
    {
      role: "status",
      className: phase === "failed" ? "anysearch-error" : phase === "saved" ? "anysearch-success" : "anysearch-note"
    },
    notice
  ))), showInlineRuntime && statusCtrl.available && /* @__PURE__ */ React.createElement(
    RuntimeStatusCard,
    {
      t,
      primitives,
      runtime: statusCtrl.runtime,
      verify: statusCtrl.verify,
      remainingSeconds: statusCtrl.remainingSeconds,
      onRefresh: () => {
        void statusCtrl.refresh();
      },
      onVerify: statusCtrl.runVerify === void 0 ? void 0 : () => {
        void statusCtrl.runVerify?.();
      }
    }
  ));
}

// src/client/components/PluginDetailBadge.tsx
function PluginDetailBadge(props) {
  const { subject, t, primitives } = props;
  const active = isAnySearchSubject(subject);
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms);
  const ref = useEffectiveApiKeyRef(void 0, void 0, forms);
  const [credential, setCredential] = React.useState(void 0);
  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    isStatusReady: props.isStatusReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: active
  });
  React.useEffect(() => {
    if (!active) return;
    let cancelled = false;
    const read = () => {
      void props.describe(ref).then(
        (state) => {
          if (!cancelled) setCredential(state);
        },
        () => {
          if (!cancelled) setCredential(void 0);
        }
      );
    };
    read();
    const off = props.subscribeCredentialChanges?.((changedRef) => {
      if (changedRef === ref) {
        read();
        void statusCtrl.refresh();
      }
    });
    return () => {
      cancelled = true;
      off?.();
    };
  }, [active, props.describe, props.subscribeCredentialChanges, ref, statusCtrl.refresh]);
  if (!active || credential === void 0) return null;
  const runtimeSnapshot = statusCtrl.runtime.value;
  const classified = runtimeSnapshot !== void 0 ? classifyRuntimeStatus(runtimeSnapshot, t) : void 0;
  let label;
  let tone;
  if (classified?.state === "cooldown") {
    label = t("badgeCooldown");
    tone = "warn";
  } else if (classified?.state === "quota") {
    label = t("badgeQuota");
    tone = "warn";
  } else if (credential.configured && !isManagedSource(credential.source)) {
    label = t("badgeEnv");
    tone = "ok";
  } else if (credential.configured) {
    label = t("badgeConfigured");
    tone = "ok";
  } else {
    label = t("badgeAnonymous");
    tone = "neutral";
  }
  const Tag = primitives?.Tag;
  if (Tag !== void 0) {
    return React.createElement(
      Tag,
      {
        tone: tone === "ok" ? "success" : tone === "warn" ? "warning" : "neutral"
      },
      label
    );
  }
  return /* @__PURE__ */ React.createElement("span", { className: "anysearch-detail-badge", "data-tone": tone }, label);
}

// src/client/components/AdvancedDiagnosticsCard.tsx
function AdvancedDiagnosticsCard({
  t,
  primitives,
  forms,
  credentialRef,
  credential,
  snapshot
}) {
  const baseUrlId = React.useId();
  const maxCharsId = React.useId();
  const { entryId: pluginEntry, snapshot: pluginSnap } = useConfigEntrySnapshot(
    forms,
    pluginEntryOf,
    forms !== void 0
  );
  const { snapshot: webSnap } = useConfigEntrySnapshot(
    forms,
    webEntryOf,
    forms !== void 0
  );
  const liveBaseUrl = fieldOf(pluginSnap.value, "baseURL") || DEFAULT_BASE_URL;
  const rawMaxChars = pluginSnap.value?.maxRenderedContentChars;
  const liveMaxChars = typeof rawMaxChars === "number" && Number.isSafeInteger(rawMaxChars) ? rawMaxChars : DEFAULT_MAX_RENDERED_CHARS;
  const userBaseUrl = fieldOf(pluginSnap.user, "baseURL");
  const userMaxChars = pluginSnap.user?.maxRenderedContentChars;
  const [baseUrlDraft, setBaseUrlDraft] = React.useState(null);
  const [maxCharsDraft, setMaxCharsDraft] = React.useState(null);
  const [saving, setSaving] = React.useState(false);
  const [saveMessage, setSaveMessage] = React.useState("");
  const [saveError, setSaveError] = React.useState("");
  const [copyState, setCopyState] = React.useState("idle");
  const displayedBaseUrl = baseUrlDraft ?? (userBaseUrl || liveBaseUrl);
  const displayedMaxChars = maxCharsDraft ?? String(userMaxChars ?? liveMaxChars);
  const baseUrlError = validateBaseUrlDraft(displayedBaseUrl);
  const maxCharsError = validateMaxCharsDraft(displayedMaxChars);
  const isDirty = baseUrlDraft !== null || maxCharsDraft !== null;
  const formReady = forms !== void 0 && pluginEntry !== void 0 && pluginSnap.status !== "absent";
  const readOnly = pluginSnap.writable === false;
  const hasOverrides = userBaseUrl !== "" || userMaxChars !== void 0;
  async function saveAdvanced() {
    if (forms === void 0 || pluginEntry === void 0 || baseUrlError !== void 0 || maxCharsError !== void 0) {
      return;
    }
    const ops = [];
    if (baseUrlDraft !== null) {
      const trimmed = baseUrlDraft.trim();
      ops.push(
        trimmed === "" || trimmed === DEFAULT_BASE_URL ? { op: "unset", path: ["baseURL"] } : { op: "set", path: ["baseURL"], value: trimmed }
      );
    }
    if (maxCharsDraft !== null) {
      const trimmed = maxCharsDraft.trim();
      const parsed = trimmed === "" ? DEFAULT_MAX_RENDERED_CHARS : Number(trimmed);
      ops.push(
        trimmed === "" || parsed === DEFAULT_MAX_RENDERED_CHARS ? { op: "unset", path: ["maxRenderedContentChars"] } : { op: "set", path: ["maxRenderedContentChars"], value: parsed }
      );
    }
    if (ops.length === 0) return;
    setSaving(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const accepted = await forms.get(pluginEntry).mutate(ops);
      if (!accepted) {
        setSaveError(t("advancedSaveFailed"));
      } else {
        setBaseUrlDraft(null);
        setMaxCharsDraft(null);
        setSaveMessage(t("advancedSaved"));
      }
    } catch {
      setSaveError(t("advancedSaveFailed"));
    } finally {
      setSaving(false);
    }
  }
  async function resetAdvanced() {
    if (forms === void 0 || pluginEntry === void 0) return;
    setSaving(true);
    setSaveMessage("");
    setSaveError("");
    try {
      const accepted = await forms.get(pluginEntry).mutate([
        { op: "unset", path: ["baseURL"] },
        { op: "unset", path: ["maxRenderedContentChars"] }
      ]);
      if (!accepted) {
        setSaveError(t("advancedSaveFailed"));
      } else {
        setBaseUrlDraft(null);
        setMaxCharsDraft(null);
        setSaveMessage(t("advancedSaved"));
      }
    } catch {
      setSaveError(t("advancedSaveFailed"));
    } finally {
      setSaving(false);
    }
  }
  const webRouting = webSnap.status !== "absent" && webSnap.status !== "loading" ? webSourceOf(webSnap) : void 0;
  const diagnosticsText = formatDiagnosticsText({
    ref: credentialRef,
    credentialConfigured: credential.configured,
    credentialSource: credential.source,
    baseURL: liveBaseUrl,
    maxRenderedContentChars: liveMaxChars,
    webSearchProvider: webRouting?.search,
    webFetchProvider: webRouting?.fetch,
    snapshot
  });
  async function handleCopy() {
    const ok = await copyToClipboard(diagnosticsText, primitives);
    setCopyState(ok ? "copied" : "failed");
  }
  const Button = primitives?.Button;
  return /* @__PURE__ */ React.createElement("details", { className: "anysearch-details" }, /* @__PURE__ */ React.createElement("summary", { className: "anysearch-details-summary" }, t("advancedTitle")), /* @__PURE__ */ React.createElement("div", { className: "anysearch-details-body" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-body" }, /* @__PURE__ */ React.createElement("h4", { className: "anysearch-card-title" }, t("advancedSettingsTitle")), !formReady ? /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("advancedUnavailable")) : /* @__PURE__ */ React.createElement(React.Fragment, null, /* @__PURE__ */ React.createElement("div", { className: "anysearch-field" }, /* @__PURE__ */ React.createElement("label", { className: "anysearch-field-label", htmlFor: baseUrlId }, t("advancedBaseUrl")), /* @__PURE__ */ React.createElement(
    "input",
    {
      id: baseUrlId,
      type: "url",
      className: "anysearch-input",
      placeholder: DEFAULT_BASE_URL,
      value: displayedBaseUrl,
      disabled: readOnly || saving,
      onChange: (event) => {
        setBaseUrlDraft(event.target.value);
        setSaveMessage("");
        setSaveError("");
      }
    }
  ), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("advancedBaseUrlHint")), baseUrlError !== void 0 && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, t(baseUrlError))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-field" }, /* @__PURE__ */ React.createElement("label", { className: "anysearch-field-label", htmlFor: maxCharsId }, t("advancedMaxChars")), /* @__PURE__ */ React.createElement(
    "input",
    {
      id: maxCharsId,
      type: "text",
      inputMode: "numeric",
      className: "anysearch-input",
      placeholder: String(DEFAULT_MAX_RENDERED_CHARS),
      value: displayedMaxChars,
      disabled: readOnly || saving,
      onChange: (event) => {
        setMaxCharsDraft(event.target.value);
        setSaveMessage("");
        setSaveError("");
      }
    }
  ), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("advancedMaxCharsHint")), maxCharsError !== void 0 && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, t(maxCharsError))), readOnly ? /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("advancedReadOnly")) : /* @__PURE__ */ React.createElement("div", { className: "anysearch-actions" }, Button !== void 0 ? React.createElement(
    Button,
    {
      key: "save-advanced",
      variant: "primary",
      size: "sm",
      disabled: !isDirty || baseUrlError !== void 0 || maxCharsError !== void 0 || saving,
      onClick: () => {
        void saveAdvanced();
      }
    },
    saving ? t("saving") : t("advancedSave")
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: !isDirty || baseUrlError !== void 0 || maxCharsError !== void 0 || saving,
      onClick: () => {
        void saveAdvanced();
      }
    },
    saving ? t("saving") : t("advancedSave")
  ), hasOverrides && /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      disabled: saving,
      onClick: () => {
        void resetAdvanced();
      }
    },
    t("advancedReset")
  )), saveMessage !== "" && /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-success" }, saveMessage), saveError !== "" && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, saveError))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-body" }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-head" }, /* @__PURE__ */ React.createElement("h4", { className: "anysearch-card-title" }, t("diagnosticsTitle")), /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-action" }, Button !== void 0 ? React.createElement(
    Button,
    {
      key: "copy-diagnostics",
      variant: "outline",
      size: "sm",
      onClick: () => {
        void handleCopy();
      }
    },
    copyState === "copied" ? t("diagnosticsCopied") : t("diagnosticsCopy")
  ) : /* @__PURE__ */ React.createElement(
    "button",
    {
      type: "button",
      className: "anysearch-text-button",
      onClick: () => {
        void handleCopy();
      }
    },
    copyState === "copied" ? t("diagnosticsCopied") : t("diagnosticsCopy")
  ))), /* @__PURE__ */ React.createElement("dl", { className: "anysearch-facts" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("diagnosticsRef")), /* @__PURE__ */ React.createElement("dd", null, credentialRef)), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("diagnosticsSource")), /* @__PURE__ */ React.createElement("dd", null, credential.configured ? sourceLabel(credential.source, t) || t("sourceFile") : t("keyUnset"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("diagnosticsBaseUrl")), /* @__PURE__ */ React.createElement("dd", null, liveBaseUrl))), /* @__PURE__ */ React.createElement("pre", { className: "anysearch-diag-pre" }, diagnosticsText), copyState === "failed" && /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-error" }, t("diagnosticsCopyFailed")), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("diagnosticsNote")), /* @__PURE__ */ React.createElement("p", { className: "anysearch-note" }, t("diagnosticsErrorHint")))));
}

// src/client/components/WebSourceCard.tsx
var PRESET_MAP = {
  anysearch: PROVIDER_PRESETS.anysearch,
  "deepseek-official": PROVIDER_PRESETS.deepseekOfficial,
  "deepseek-search-api": PROVIDER_PRESETS.deepseekSearchApi
};
function WebSourceCard({ subject, forms, t, primitives }) {
  const active = isAnySearchSubject(subject);
  const { snapshot } = useConfigEntrySnapshot(forms, webEntryOf, active);
  const [busy, setBusy] = React.useState(false);
  const [failure, setFailure] = React.useState("");
  if (!active) return null;
  if (snapshot.status === "absent") {
    return /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-status-note" }, t("webSourceUnavailable"));
  }
  if (snapshot.status === "loading") {
    return /* @__PURE__ */ React.createElement("p", { role: "status", className: "anysearch-status-note" }, t("webSourceLoading"));
  }
  const Button = primitives?.Button;
  const source = webSourceOf(snapshot);
  const readOnly = snapshot.writable === false;
  const presets = availableOfficialPresets(forms);
  const composed = {
    searchProvider: fieldOf(snapshot.base, "searchProvider"),
    fetchProvider: fieldOf(snapshot.base, "fetchProvider")
  };
  function opsForPreset(presetId) {
    const target = PRESET_MAP[presetId];
    const ops = [];
    for (const field of ["searchProvider", "fetchProvider"]) {
      const value = target[field];
      ops.push(
        value === composed[field] && composed[field] !== "" ? { op: "unset", path: [field] } : { op: "set", path: [field], value }
      );
    }
    return ops;
  }
  async function applyPreset(presetId) {
    const entry = webEntryOf(forms);
    if (entry === void 0) return;
    setBusy(true);
    setFailure("");
    try {
      const accepted = await forms.get(entry).mutate(opsForPreset(presetId));
      if (!accepted) setFailure(t("webSourceRefused"));
    } catch {
      setFailure(t("webSourceRefused"));
    } finally {
      setBusy(false);
    }
  }
  const quickTarget = source.pointing ? presets.includes("deepseek-official") ? "deepseek-official" : "deepseek-search-api" : "anysearch";
  const leadCopy = source.pointing ? t("webSourceLeadAnysearch") : source.activePreset === "deepseek-official" || source.activePreset === "deepseek-search-api" ? t("webSourceLeadOfficial") : t("webSourceLeadCustom", {
    search: source.search || t("webSourceNone"),
    fetch: source.fetch || t("webSourceNone")
  });
  const presetMeta = (id) => {
    switch (id) {
      case "anysearch":
        return { name: t("webSourcePresetAnysearch"), desc: t("webSourcePresetAnysearchDesc") };
      case "deepseek-official":
        return { name: t("webSourcePresetOfficial"), desc: t("webSourcePresetOfficialDesc") };
      case "deepseek-search-api":
        return { name: t("webSourcePresetSearchApi"), desc: t("webSourcePresetSearchApiDesc") };
    }
  };
  return /* @__PURE__ */ React.createElement("section", { className: "anysearch-card", "aria-label": t("webSourceTitle") }, /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-head" }, /* @__PURE__ */ React.createElement("h3", { className: "anysearch-status-title" }, t("webSourceTitle")), Button !== void 0 && !readOnly && /* @__PURE__ */ React.createElement("div", { className: "anysearch-status-action" }, React.createElement(
    Button,
    {
      key: "quick-switch",
      variant: "outline",
      size: "sm",
      disabled: busy,
      onClick: () => {
        void applyPreset(quickTarget);
      }
    },
    busy ? t("webSourceBusy") : source.pointing ? t("webSourceRestore") : t("webSourceSwitch")
  ))), /* @__PURE__ */ React.createElement("div", { className: "anysearch-card-body" }, /* @__PURE__ */ React.createElement("p", { className: "anysearch-lead" }, leadCopy), !readOnly && /* @__PURE__ */ React.createElement("div", { className: "anysearch-presets-wrap" }, /* @__PURE__ */ React.createElement(
    "div",
    {
      className: "anysearch-presets",
      role: "radiogroup",
      "aria-label": t("webSourceModeLabel")
    },
    presets.map((presetId) => {
      const info = presetMeta(presetId);
      const selected = source.activePreset === presetId;
      return /* @__PURE__ */ React.createElement(
        "button",
        {
          key: presetId,
          type: "button",
          role: "radio",
          "aria-checked": selected,
          className: "anysearch-preset-btn",
          "data-preset": presetId,
          "data-active": selected ? "true" : "false",
          disabled: busy,
          onClick: () => {
            if (selected || busy) return;
            void applyPreset(presetId);
          }
        },
        /* @__PURE__ */ React.createElement("span", { className: "anysearch-preset-head" }, /* @__PURE__ */ React.createElement("span", { className: "anysearch-preset-radio", "aria-hidden": "true" }), /* @__PURE__ */ React.createElement("span", { className: "anysearch-preset-name" }, info.name)),
        /* @__PURE__ */ React.createElement("span", { className: "anysearch-preset-desc" }, info.desc)
      );
    })
  )), /* @__PURE__ */ React.createElement("dl", { className: "anysearch-facts" }, /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("webSourceSearch")), /* @__PURE__ */ React.createElement("dd", { title: source.search || t("webSourceNone") }, source.search || t("webSourceNone"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("webSourceFetch")), /* @__PURE__ */ React.createElement("dd", { title: source.fetch || t("webSourceNone") }, source.fetch || t("webSourceNone"))), /* @__PURE__ */ React.createElement("div", null, /* @__PURE__ */ React.createElement("dt", null, t("webSourceLayer")), /* @__PURE__ */ React.createElement("dd", null, source.overridden ? t("webSourceProfile") : t("webSourceBundle")))), /* @__PURE__ */ React.createElement("p", { className: "anysearch-status-note" }, readOnly ? t("webSourceReadOnly") : t("webSourceHint")), failure !== "" && /* @__PURE__ */ React.createElement("p", { role: "alert", className: "anysearch-error" }, failure)));
}

// src/client/components/SettingsSection.tsx
function AnySearchSettingsSection(props) {
  const { t, primitives } = props;
  const forms = useDynamicConfigForms(props.getConfigForms, props.subscribeConfigForms);
  const effectiveRef = useEffectiveApiKeyRef(props.fixedRef, void 0, forms);
  const [summaryCred, setSummaryCred] = React.useState({
    configured: false,
    writable: true,
    source: void 0
  });
  const [credLoaded, setCredLoaded] = React.useState(false);
  const statusCtrl = useRuntimeStatus({
    loadStatus: props.loadStatus,
    verifyConnection: props.verifyConnection,
    isStatusReady: props.isStatusReady,
    isVerifyReady: props.isVerifyReady,
    subscribeStatusRemote: props.subscribeStatusRemote,
    enabled: true
  });
  const { snapshot: webSnapshot } = useConfigEntrySnapshot(forms, webEntryOf, forms !== void 0);
  const refreshSummaryCred = React.useCallback(async () => {
    try {
      const state = await props.describe(effectiveRef);
      setSummaryCred(state);
      setCredLoaded(true);
    } catch {
      setCredLoaded(false);
    }
  }, [effectiveRef, props.describe]);
  React.useEffect(() => {
    let cancelled = false;
    void props.describe(effectiveRef).then(
      (state) => {
        if (!cancelled) {
          setSummaryCred(state);
          setCredLoaded(true);
        }
      },
      () => {
        if (!cancelled) setCredLoaded(false);
      }
    );
    return () => {
      cancelled = true;
    };
  }, [effectiveRef, props.describe]);
  const handleCredentialMutated = React.useCallback(() => {
    void refreshSummaryCred();
    void statusCtrl.refresh();
  }, [refreshSummaryCred, statusCtrl.refresh]);
  const runtimeSnapshot = statusCtrl.runtime.value;
  const classified = runtimeSnapshot !== void 0 ? classifyRuntimeStatus(runtimeSnapshot, t) : void 0;
  const authPillLabel = !credLoaded ? t("loading") : summaryCred.configured && !isManagedSource(summaryCred.source) ? t("badgeEnv") : summaryCred.configured ? t("badgeConfigured") : t("badgeAnonymous");
  const authPillTone = !credLoaded ? "neutral" : summaryCred.configured ? "ok" : "neutral";
  const healthPillLabel = classified === void 0 ? void 0 : classified.state === "ok" ? t("statusAvailable") : classified.state === "cooldown" ? statusCtrl.remainingSeconds > 0 ? t("statusCoolingCountdown", { seconds: String(statusCtrl.remainingSeconds) }) : t("statusCooling") : classified.state === "quota" ? classified.isAnonymousQuota ? t("statusQuotaAnonymous") : t("statusQuotaCredential") : classified.state === "retry" ? t("statusRetry") : t("statusUnavailable");
  const healthPillTone = classified === void 0 ? "neutral" : classified.state === "ok" ? "ok" : classified.state === "error" ? "error" : "warn";
  const webRoutingReady = forms !== void 0 && webSnapshot.status !== "absent" && webSnapshot.status !== "loading";
  const webRouting = webRoutingReady ? webSourceOf(webSnapshot) : void 0;
  return /* @__PURE__ */ React.createElement("div", { className: "anysearch-settings" }, /* @__PURE__ */ React.createElement("header", { className: "anysearch-settings-head" }, /* @__PURE__ */ React.createElement("h2", { className: "anysearch-settings-title" }, t("settingsTitle")), /* @__PURE__ */ React.createElement("p", { className: "anysearch-settings-hint" }, t("settingsHint")), /* @__PURE__ */ React.createElement("div", { className: "anysearch-summary-strip", "aria-label": t("statusTitle") }, /* @__PURE__ */ React.createElement("span", { className: "anysearch-pill", "data-tone": authPillTone }, authPillLabel), healthPillLabel !== void 0 && /* @__PURE__ */ React.createElement("span", { className: "anysearch-pill", "data-tone": healthPillTone }, /* @__PURE__ */ React.createElement("span", { className: "anysearch-status-dot", "data-state": classified?.state ?? "ok" }), healthPillLabel), webRouting !== void 0 && /* @__PURE__ */ React.createElement("span", { className: "anysearch-pill", "data-tone": webRouting.pointing ? "ok" : "neutral" }, webRouting.pointing ? t("summaryBarRoutingAnysearch") : t("summaryBarRoutingOther")))), /* @__PURE__ */ React.createElement(
    PluginUpdateBanner,
    {
      t,
      primitives,
      checkPluginUpdate: props.checkPluginUpdate,
      applyPluginUpdate: props.applyPluginUpdate,
      subscribePluginManager: props.subscribePluginManager
    }
  ), /* @__PURE__ */ React.createElement(
    ApiKeyCard,
    {
      ...props,
      view: "page",
      hideRuntimeCard: true,
      hideUpdateBanner: true,
      onCredentialMutated: handleCredentialMutated
    }
  ), statusCtrl.available && /* @__PURE__ */ React.createElement(
    RuntimeStatusCard,
    {
      t,
      primitives,
      runtime: statusCtrl.runtime,
      verify: statusCtrl.verify,
      remainingSeconds: statusCtrl.remainingSeconds,
      onRefresh: () => {
        void statusCtrl.refresh();
      },
      onVerify: statusCtrl.runVerify === void 0 ? void 0 : () => {
        void statusCtrl.runVerify?.();
      }
    }
  ), forms !== void 0 && /* @__PURE__ */ React.createElement(
    WebSourceCard,
    {
      subject: { pkg: PACKAGE },
      forms,
      t,
      primitives
    }
  ), /* @__PURE__ */ React.createElement(
    AdvancedDiagnosticsCard,
    {
      t,
      primitives,
      forms,
      credentialRef: effectiveRef,
      credential: summaryCred,
      snapshot: runtimeSnapshot
    }
  ));
}

// src/client/locales.ts
var zh = {
  nav: "AnySearch",
  settingsTitle: "AnySearch",
  settingsHint: "管理 API Key、检测连通性，并选择 DSH 原生联网工具所使用的搜索源。",
  summary: "配置 AnySearch API Key 以解锁更高搜索与抓取额度（未配置时也可使用匿名试用额度）。",
  credentialGroup: "API Key 与连接",
  apiKeyGetHint: "还没有 API Key？",
  apiKeyGet: "获取 API Key",
  apiKeySignupCta: "去注册并获取免费 API Key",
  apiKey: "API Key",
  apiKeyHint: "保存在 DSH 受管凭据（{ref}）中；留空表示保持当前密钥。",
  apiKeyHintUnset: "保存在 DSH 受管凭据（{ref}）中；保存后不会在页面回显。",
  apiKeyPlaceholderMissing: "粘贴 API Key（如 as_sk_...）",
  apiKeyPlaceholderConfigured: "已保存；留空表示不修改",
  apiKeyPlaceholderEnv: "由环境变量提供；保存新密钥可覆盖",
  keySet: "已配置密钥",
  keyUnset: "未配置（匿名试用）",
  keyEnv: "由环境变量提供",
  apiKeyEnvHint: "当前密钥来自 {source}（{ref}），无法在页面直接清除。请删除该环境变量并重启 DSH，或在上方保存一个新密钥覆盖它。",
  sourceFile: "DSH 凭据文件",
  sourceEnv: "进程环境变量",
  sourceUserEnv: "Windows 用户环境变量",
  sourceProjectEnv: "项目环境变量",
  keyBlank: "不能仅输入空格；如需删除密钥请使用「清除密钥」。",
  keyBearerPrefix: '请去掉开头的 "Bearer " 前缀，只粘贴纯 API Key。',
  keyEnvLine: "检测到整行环境变量格式（KEY=VALUE），请只粘贴等号后面的 API Key 值。",
  keyQuoted: "请去掉 API Key 首尾的引号。",
  keyPlaceholder: "这是一个示例占位符，请粘贴你在 AnySearch 控制台生成的真实 API Key。",
  keyIllegalCharacters: "API Key 包含空格或非法字符，请检查是否多复制了换行或符号。",
  loading: "正在读取凭据状态…",
  loadFailed: "读取凭据状态失败。",
  unavailable: "本部署没有提供凭据服务，无法在这里写入密钥。",
  readOnly: "凭据来源是只读的，无法在这里写入。",
  uiUnavailable: "当前 dsh web 前端不提供本页依赖的界面组件（client-ui-primitives），请升级 dsh 后重试。",
  save: "保存",
  saving: "保存中…",
  saved: "已保存；新密钥已立即生效，无需重启或等待。",
  clear: "清除密钥",
  clearConfirm: "确认清除",
  clearCancel: "取消",
  cleared: "已清除密钥；搜索已回到匿名试用额度。",
  clearedAmbient: "已清除凭据文件中的密钥；当前仍由 {source} 提供。",
  clearFailed: "清除失败：",
  verifyAction: "测试连接",
  verifyRunning: "正在测试…",
  verifyOkCredential: "连接正常（API Key 鉴权有效 · {latencyMs} ms · 可用 {domains} 个垂类）",
  verifyOkAnonymous: "连接正常（匿名模式 · {latencyMs} ms · 可用 {domains} 个垂类；仅校验连通性，不消耗搜索额度）",
  verifyFailedPrefix: "测试失败：",
  verifyFailedAuth: "API Key 被拒绝（HTTP {status}），请检查密钥是否正确或已过期。",
  verifyFailedQuota: "额度已用尽（HTTP 402），请前往控制台查看套餐或等待重置。",
  verifyFailedNetwork: "无法连接到 AnySearch 服务（{detail}）。",
  statusTitle: "运行状态",
  statusRefresh: "刷新",
  statusLoading: "正在读取状态…",
  statusFailed: "读取状态失败：",
  statusAvailable: "运行正常",
  statusCooling: "冷却中",
  statusCoolingCountdown: "冷却中（约 {seconds} 秒后自动恢复）",
  statusUnavailable: "不可用",
  statusRetry: "冷却已结束，可重试",
  statusQuotaAnonymous: "匿名试用额度已用尽",
  statusQuotaCredential: "账号额度已用尽",
  statusQuotaAnonymousHint: "匿名每日试用额度已耗尽。注册 AnySearch 账号并配置 API Key 即可立即继续使用。",
  statusQuotaCredentialHint: "当前账号额度已耗尽，请检查套餐余量或等待额度重置。",
  statusLastFailure: "最近失败",
  statusNoFailure: "最近没有失败记录",
  statusReason: "原因：",
  statusFailureTimeout: "请求超时",
  statusFailureNetwork: "网络或连接失败",
  statusFailureCredential: "凭据配置错误",
  statusFailureInvalidResponse: "上游返回格式异常",
  statusCheckedAt: "上次检查：{time}",
  timeNow: "刚刚",
  timeMinutes: "{n} 分钟前",
  timeHours: "{n} 小时前",
  timeDays: "{n} 天前",
  timeMonths: "{n} 个月前",
  timeYears: "{n} 年前",
  statusHint: "基于最近一次实际请求或手动测试；换 Key 后会自动清除冷却。",
  webSourceTitle: "原生联网工具路由",
  webSourceLeadAnysearch: "DSH 原生 web_search 与 web_fetch 当前均由 AnySearch 提供。",
  webSourceLeadOfficial: "DSH 原生联网工具当前使用 DeepSeek 官方提供方。",
  webSourceLeadCustom: "DSH 原生联网工具当前指向其他配置（搜索：{search}，抓取：{fetch}）。",
  webSourceSearch: "web_search",
  webSourceFetch: "web_fetch",
  webSourceLayer: "配置来源",
  webSourceProfile: "当前 profile 覆盖",
  webSourceBundle: "插件默认（未被覆盖）",
  webSourceNone: "未指定（自动选择）",
  webSourceModeLabel: "切换提供方模式",
  webSourcePresetAnysearch: "AnySearch",
  webSourcePresetAnysearchDesc: "web_search + web_fetch 均使用 AnySearch",
  webSourcePresetOfficial: "DeepSeek 官方默认",
  webSourcePresetOfficialDesc: "DeepSeek Messages 搜索 + 本地 HTTP 抓取（账号开箱即用）",
  webSourcePresetSearchApi: "DeepSeek Search API",
  webSourcePresetSearchApiDesc: "新版 DeepSeek Search & Fetch API（需配置对应 API Key）",
  webSourceSwitch: "切换为 AnySearch",
  webSourceRestore: "切回 DeepSeek 官方默认",
  webSourceBusy: "正在应用…",
  webSourceRefused: "切换未成功；配置可能在别处被改动，已重新读取。",
  webSourceReadOnly: "当前配置只读，无法在这里切换。",
  webSourceLoading: "正在读取搜索源状态…",
  webSourceUnavailable: "本部署没有将原生搜索源暴露为可编辑配置，因此无法在这里显示或切换。",
  webSourceHint: "切换后下一次搜索即生效，无需重启 DSH。",
  advancedTitle: "高级设置与诊断信息",
  advancedSettingsTitle: "端点与内容预算",
  advancedBaseUrl: "API 基础地址（Base URL）",
  advancedBaseUrlHint: "默认 https://api.anysearch.com；留空恢复默认。修改后立即生效，无需重启。",
  advancedBaseUrlInvalid: "请输入合法的绝对 URL（如 https://api.anysearch.com）。",
  advancedBaseUrlProtocol: "API 基础地址必须以 http:// 或 https:// 开头。",
  advancedBaseUrlCredentials: "API 基础地址不能包含内嵌用户名或密码。",
  advancedMaxChars: "单次高级搜索最大输出字符数",
  advancedMaxCharsHint: "控制 anysearch_search / anysearch_batch_search 返回给模型的清洗正文上限，默认 12000；留空恢复默认。",
  advancedMaxCharsInvalid: "请输入大于等于 1 的正整数，或留空恢复默认。",
  advancedSave: "保存高级设置",
  advancedReset: "恢复默认",
  advancedSaved: "高级设置已保存并立即生效。",
  advancedSaveFailed: "保存高级设置失败；配置可能被并发修改，已重新读取。",
  advancedReadOnly: "当前配置只读，无法修改高级设置。",
  advancedUnavailable: "本部署未暴露该插件的可编辑配置表单，请在 profile 中修改 baseURL / maxRenderedContentChars。",
  diagnosticsTitle: "排障诊断信息",
  diagnosticsCopy: "复制诊断信息",
  diagnosticsCopied: "已复制到剪贴板",
  diagnosticsCopyFailed: "复制失败，请手动选中复制。",
  diagnosticsNote: "不包含任何明文 API Key，可直接发给技术支持用于排查。",
  diagnosticsRef: "凭据引用",
  diagnosticsSource: "凭据来源",
  diagnosticsBaseUrl: "当前端点",
  diagnosticsErrorHint: "插件停用时原生工具会报 WEB_PROVIDER_CONFIGURED_MISSING；凭据冷却期间会报 WEB_PROVIDER_CONFIGURED_UNAVAILABLE（更新密钥后立即恢复）。",
  badgeConfigured: "已配密钥",
  badgeEnv: "环境变量密钥",
  badgeAnonymous: "匿名试用",
  badgeCooldown: "冷却中",
  badgeQuota: "额度已用尽",
  summaryBarRoutingAnysearch: "原生搜索：AnySearch",
  summaryBarRoutingOther: "原生搜索：其他",
  updateBannerLabel: "插件更新提示",
  updateAvailableTitle: "发现新版本 v{version}",
  updateAvailableHint: "当前已加载 v{current}。确认后将由 DSH 更新插件包，更新完成后需重启 DSH 生效。",
  updateAction: "立即更新",
  updateConfirm: "确认更新到 v{version}",
  updateCancel: "取消",
  updating: "正在更新…",
  updateRetry: "重试更新",
  updateSucceededRestart: "已更新到 v{version}，请重启 DSH 使新版插件生效。",
  updateFailedPrefix: "更新失败：",
  updateCancelled: "已取消更新。",
  updateCopyCommand: "复制升级命令",
  updateCommandCopied: "已复制命令"
};
var en = {
  nav: "AnySearch",
  settingsTitle: "AnySearch",
  settingsHint: "Manage your API key, test connectivity, and choose which provider serves DSH native web tools.",
  summary: "Configure an AnySearch API key for higher search and extract limits (anonymous trial works without a key).",
  credentialGroup: "API key & connection",
  apiKeyGetHint: "No API key yet?",
  apiKeyGet: "Get an API key",
  apiKeySignupCta: "Sign up & get a free API key",
  apiKey: "API key",
  apiKeyHint: "Stored in DSH managed credentials ({ref}); leave blank to keep the current key.",
  apiKeyHintUnset: "Stored in DSH managed credentials ({ref}); it is never shown again after saving.",
  apiKeyPlaceholderMissing: "Paste your API key (e.g. as_sk_...)",
  apiKeyPlaceholderConfigured: "Saved; leave blank to keep it",
  apiKeyPlaceholderEnv: "Provided by environment; save a new key to override",
  keySet: "Key configured",
  keyUnset: "Not configured (anonymous trial)",
  keyEnv: "Provided by environment",
  apiKeyEnvHint: "This key comes from {source} ({ref}) and cannot be cleared here. Remove that environment variable and restart DSH, or save a new key above to override it.",
  sourceFile: "DSH credentials file",
  sourceEnv: "process environment",
  sourceUserEnv: "Windows user environment",
  sourceProjectEnv: "project environment",
  keyBlank: 'Whitespace alone cannot be saved; use "Clear key" to remove a stored key.',
  keyBearerPrefix: 'Remove the leading "Bearer " prefix and paste only the raw API key.',
  keyEnvLine: 'Detected an environment assignment (KEY=VALUE). Paste only the key value after "=".',
  keyQuoted: "Remove surrounding quotes from the API key.",
  keyPlaceholder: "That looks like a placeholder value. Paste a real API key from the AnySearch console.",
  keyIllegalCharacters: "The API key contains spaces or invalid characters. Check for stray line breaks or symbols.",
  loading: "Reading credential state…",
  loadFailed: "Could not read the credential state.",
  unavailable: "This deployment serves no credential service, so a key cannot be written here.",
  readOnly: "The credential source is read-only, so a key cannot be written here.",
  uiUnavailable: "This dsh web frontend does not provide the UI primitives (client-ui-primitives) required by this page; upgrade dsh and retry.",
  save: "Save",
  saving: "Saving…",
  saved: "Saved; the new key takes effect immediately with no restart or cooldown wait.",
  clear: "Clear key",
  clearConfirm: "Confirm clear",
  clearCancel: "Cancel",
  cleared: "Key cleared; searches are back to anonymous trial limits.",
  clearedAmbient: "Removed the stored file key; {source} still provides one.",
  clearFailed: "Clear failed: ",
  verifyAction: "Test connection",
  verifyRunning: "Testing…",
  verifyOkCredential: "Connected (API key valid · {latencyMs} ms · {domains} domains)",
  verifyOkAnonymous: "Connected (anonymous mode · {latencyMs} ms · {domains} domains; checks connectivity without using search quota)",
  verifyFailedPrefix: "Test failed: ",
  verifyFailedAuth: "API key was rejected (HTTP {status}). Check that the key is valid and active.",
  verifyFailedQuota: "Quota exhausted (HTTP 402). Check your plan in the console or wait for reset.",
  verifyFailedNetwork: "Could not reach AnySearch ({detail}).",
  statusTitle: "Runtime status",
  statusRefresh: "Refresh",
  statusLoading: "Reading status…",
  statusFailed: "Could not read status: ",
  statusAvailable: "Healthy",
  statusCooling: "Cooling down",
  statusCoolingCountdown: "Cooling down (resumes in ~{seconds}s)",
  statusUnavailable: "Unavailable",
  statusRetry: "Cooldown ended, ready to retry",
  statusQuotaAnonymous: "Anonymous quota exhausted",
  statusQuotaCredential: "Account quota exhausted",
  statusQuotaAnonymousHint: "Daily anonymous trial quota is exhausted. Register an AnySearch account and add an API key to continue right away.",
  statusQuotaCredentialHint: "Your account quota is exhausted. Check your plan or wait for the quota to reset.",
  statusLastFailure: "Last failure",
  statusNoFailure: "No recent failure",
  statusReason: "Reason: ",
  statusFailureTimeout: "Request timed out",
  statusFailureNetwork: "Network or connection error",
  statusFailureCredential: "Credential configuration error",
  statusFailureInvalidResponse: "Unexpected upstream response",
  statusCheckedAt: "Checked {time}",
  timeNow: "just now",
  timeMinutes: "{n}m ago",
  timeHours: "{n}h ago",
  timeDays: "{n}d ago",
  timeMonths: "{n}mo ago",
  timeYears: "{n}y ago",
  statusHint: "Reflects the latest request or connection test; updating the API key clears cooldowns immediately.",
  webSourceTitle: "Native web tool routing",
  webSourceLeadAnysearch: "DSH native web_search and web_fetch are currently served by AnySearch.",
  webSourceLeadOfficial: "DSH native web tools are currently using DeepSeek official providers.",
  webSourceLeadCustom: "DSH native web tools currently use custom providers (search: {search}, fetch: {fetch}).",
  webSourceSearch: "web_search",
  webSourceFetch: "web_fetch",
  webSourceLayer: "Configuration layer",
  webSourceProfile: "Overridden by this profile",
  webSourceBundle: "Plugin default (not overridden)",
  webSourceNone: "not specified (auto-selected)",
  webSourceModeLabel: "Select provider preset",
  webSourcePresetAnysearch: "AnySearch",
  webSourcePresetAnysearchDesc: "Route both web_search and web_fetch through AnySearch",
  webSourcePresetOfficial: "DeepSeek official default",
  webSourcePresetOfficialDesc: "DeepSeek Messages search + local HTTP fetch (works out of the box with a DeepSeek account)",
  webSourcePresetSearchApi: "DeepSeek Search API",
  webSourcePresetSearchApiDesc: "DeepSeek Search & Fetch API (requires Search API key)",
  webSourceSwitch: "Switch to AnySearch",
  webSourceRestore: "Switch to DeepSeek official default",
  webSourceBusy: "Applying…",
  webSourceRefused: "The change did not go through; settings may have changed elsewhere and were re-read.",
  webSourceReadOnly: "This configuration is read-only and cannot be changed here.",
  webSourceLoading: "Reading provider state…",
  webSourceUnavailable: "This deployment does not expose native provider selection as an editable form.",
  webSourceHint: "Changes apply on the next search with no DSH restart required.",
  advancedTitle: "Advanced settings & diagnostics",
  advancedSettingsTitle: "Endpoint & output budget",
  advancedBaseUrl: "API Base URL",
  advancedBaseUrlHint: "Default https://api.anysearch.com; leave blank to restore default. Applies immediately without restart.",
  advancedBaseUrlInvalid: "Enter a valid absolute URL (e.g. https://api.anysearch.com).",
  advancedBaseUrlProtocol: "API Base URL must start with http:// or https://.",
  advancedBaseUrlCredentials: "API Base URL must not include embedded credentials.",
  advancedMaxChars: "Max rendered content characters per advanced search",
  advancedMaxCharsHint: "Caps cleaned content passed to the model by anysearch_search / anysearch_batch_search (default 12000; blank resets).",
  advancedMaxCharsInvalid: "Enter a positive integer (>= 1), or leave blank to restore the default.",
  advancedSave: "Save advanced settings",
  advancedReset: "Reset to default",
  advancedSaved: "Advanced settings saved and applied immediately.",
  advancedSaveFailed: "Could not save advanced settings; the form was re-read.",
  advancedReadOnly: "Configuration is read-only; advanced settings cannot be edited here.",
  advancedUnavailable: "Editable plugin settings are not exposed in this deployment; edit baseURL / maxRenderedContentChars in your profile instead.",
  diagnosticsTitle: "Troubleshooting diagnostics",
  diagnosticsCopy: "Copy diagnostics",
  diagnosticsCopied: "Copied to clipboard",
  diagnosticsCopyFailed: "Copy failed; select and copy manually.",
  diagnosticsNote: "Contains no secret API keys and is safe to share when troubleshooting.",
  diagnosticsRef: "Credential ref",
  diagnosticsSource: "Credential source",
  diagnosticsBaseUrl: "Active endpoint",
  diagnosticsErrorHint: "When disabled, native tools report WEB_PROVIDER_CONFIGURED_MISSING. During auth cooldown they report WEB_PROVIDER_CONFIGURED_UNAVAILABLE (updating your key clears it immediately).",
  badgeConfigured: "Key set",
  badgeEnv: "Env key",
  badgeAnonymous: "Anonymous trial",
  badgeCooldown: "Cooling down",
  badgeQuota: "Quota exhausted",
  summaryBarRoutingAnysearch: "Native web: AnySearch",
  summaryBarRoutingOther: "Native web: Other",
  updateBannerLabel: "Plugin update notice",
  updateAvailableTitle: "New version v{version} available",
  updateAvailableHint: "Currently running v{current}. Confirm to update via DSH, then restart DSH to load the new UI.",
  updateAction: "Update now",
  updateConfirm: "Confirm update to v{version}",
  updateCancel: "Cancel",
  updating: "Updating…",
  updateRetry: "Retry update",
  updateSucceededRestart: "Updated to v{version}. Restart DSH to load the updated plugin.",
  updateFailedPrefix: "Update failed: ",
  updateCancelled: "Update cancelled.",
  updateCopyCommand: "Copy update command",
  updateCommandCopied: "Command copied"
};

// src/client/index.tsx
var inject = ["slots", "locale", "remote", "remote.credentials"];
function isValidConfigForms(value) {
  if (value === null || typeof value !== "object") return false;
  const candidate = value;
  return typeof candidate.get === "function" && typeof candidate.describe === "function";
}
function resolveStatusRemote(ctx) {
  if (typeof ctx.get === "function") {
    const fromGet = ctx.get("remote.anysearchStatus");
    return fromGet !== void 0 && typeof fromGet.status === "function" ? fromGet : void 0;
  }
  const direct = ctx.remote?.anysearchStatus;
  return direct !== void 0 && typeof direct.status === "function" ? direct : void 0;
}
function resolvePluginManager(ctx) {
  const candidate = typeof ctx.get === "function" ? ctx.get("remote.pluginManager") : ctx.remote?.pluginManager;
  if (candidate === null || typeof candidate !== "object") return void 0;
  return typeof candidate.listVersions === "function" || typeof candidate.updateBundle === "function" ? candidate : void 0;
}
async function fetchNpmLatestVersion() {
  const fetchFn = globalThis.fetch;
  if (typeof fetchFn !== "function") {
    return { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
  }
  const AbortCtrl = globalThis.AbortController;
  const controller = typeof AbortCtrl === "function" ? new AbortCtrl() : void 0;
  const timer = controller !== void 0 && typeof setTimeout === "function" ? setTimeout(() => {
    controller.abort();
  }, UPDATE_FETCH_TIMEOUT_MS) : void 0;
  try {
    const response = await fetchFn(NPM_LATEST_URL, {
      ...controller !== void 0 ? { signal: controller.signal } : {},
      headers: { accept: "application/json" }
    });
    if (!response.ok) {
      return { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
    }
    const body = await response.json();
    if (body === null || typeof body !== "object" || typeof body.version !== "string" || typeof body.deprecated === "string" && body.deprecated !== "") {
      return { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
    }
    const latest = body.version.trim();
    const cmp = compareStableSemver(latest, CURRENT_PLUGIN_VERSION);
    if (cmp !== void 0 && cmp > 0) {
      return {
        status: "available",
        currentVersion: CURRENT_PLUGIN_VERSION,
        latestVersion: latest,
        canAutoUpdate: false,
        source: "npm-registry"
      };
    }
    return { status: "up-to-date", currentVersion: CURRENT_PLUGIN_VERSION };
  } catch {
    return { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
  } finally {
    if (timer !== void 0 && typeof clearTimeout === "function") {
      clearTimeout(timer);
    }
  }
}
function apply(ctx) {
  const primitives = tryRequirePrimitives();
  const t = ctx.locale.bind(NS);
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), `${PACKAGE}: dictionaries`);
  ctx.effect(() => injectStyles(), `${PACKAGE}: styles`);
  const credentialListeners = /* @__PURE__ */ new Set();
  ctx.effect(() => {
    const remote = ctx.remote;
    if (remote === void 0 || typeof remote.$on !== "function") return () => void 0;
    return remote.$on("credentials/reference-updated", (ref) => {
      if (typeof ref !== "string") return;
      for (const listener of credentialListeners) listener(ref);
    });
  }, `${PACKAGE}: credential invalidations`);
  const statusRemoteListeners = /* @__PURE__ */ new Set();
  let activeStatusRemote = resolveStatusRemote(ctx);
  const notifyStatusRemote = () => {
    for (const listener of statusRemoteListeners) listener();
  };
  ctx.effect(() => {
    let disposed = false;
    let unmountRemote;
    const remote = ctx.remote;
    if (activeStatusRemote === void 0 && remote !== void 0 && typeof remote.$mount === "function") {
      void remote.$mount(STATUS_CONTRIBUTION).then(
        (dispose) => {
          if (disposed) {
            dispose?.();
            return;
          }
          unmountRemote = dispose;
          const mounted = resolveStatusRemote(ctx);
          if (mounted !== void 0) {
            activeStatusRemote = mounted;
            notifyStatusRemote();
          }
        },
        () => {
        }
      );
    }
    return () => {
      disposed = true;
      activeStatusRemote = void 0;
      unmountRemote?.();
    };
  }, `${PACKAGE}: status remote`);
  const loadStatus = () => {
    const statusRemote = activeStatusRemote ?? resolveStatusRemote(ctx);
    if (statusRemote === void 0) {
      return Promise.reject(new Error("AnySearch status remote is unavailable"));
    }
    return statusRemote.status().then((raw) => {
      const result = unwrap(raw, "anysearchStatus.status");
      if (result?.value === void 0) throw new Error("AnySearch status returned no value");
      return result.value;
    });
  };
  const verifyConnection = () => {
    const statusRemote = activeStatusRemote ?? resolveStatusRemote(ctx);
    if (statusRemote === void 0 || typeof statusRemote.verify !== "function") {
      return Promise.reject(new Error("AnySearch verify remote is unavailable"));
    }
    return statusRemote.verify().then((raw) => {
      const result = unwrap(raw, "anysearchStatus.verify");
      if (result?.value === void 0) throw new Error("AnySearch verify returned no value");
      return result.value;
    });
  };
  const configFormsListeners = /* @__PURE__ */ new Set();
  let activeConfigForms;
  let detailSectionRegistered = false;
  const attachConfigForms = (forms) => {
    if (!isValidConfigForms(forms)) return;
    activeConfigForms = forms;
    for (const listener of configFormsListeners) listener();
    if (!detailSectionRegistered) {
      detailSectionRegistered = true;
      const WebSourceSection = (props) => /* @__PURE__ */ React.createElement(
        WebSourceCard,
        {
          ...props,
          forms,
          t,
          primitives
        }
      );
      ctx.slots.inject(
        "plugins.detail.section",
        () => ctx.slots.register(
          {
            name: "plugins.detail.section",
            id: `${PACKAGE}.web-source`,
            order: 50,
            locale: NS
          },
          WebSourceSection
        )
      );
    }
  };
  const initialConfigForms = typeof ctx.get === "function" ? ctx.get("configForms") : ctx.configForms;
  if (isValidConfigForms(initialConfigForms)) {
    attachConfigForms(initialConfigForms);
  } else if (typeof ctx.inject === "function") {
    ctx.inject(["configForms"], (subCtx) => {
      attachConfigForms(subCtx.configForms);
    });
  }
  const pluginManagerListeners = /* @__PURE__ */ new Set();
  let activePluginManager = resolvePluginManager(ctx);
  let cachedUpdate;
  let inFlightUpdate;
  let inFlightApply;
  if (activePluginManager === void 0 && typeof ctx.inject === "function") {
    ctx.inject(["remote.pluginManager"], (subCtx) => {
      const resolved = resolvePluginManager(subCtx);
      if (resolved === void 0) return;
      activePluginManager = resolved;
      if (cachedUpdate !== void 0 && (cachedUpdate.info.status !== "available" || !cachedUpdate.info.canAutoUpdate)) {
        cachedUpdate = void 0;
      }
      for (const listener of pluginManagerListeners) listener();
    });
  }
  const checkPluginUpdate = (force = false) => {
    if (!force && cachedUpdate !== void 0 && Date.now() - cachedUpdate.at < UPDATE_CHECK_TTL_MS) {
      return Promise.resolve(cachedUpdate.info);
    }
    if (!force && inFlightUpdate !== void 0) {
      return inFlightUpdate;
    }
    const run = (async () => {
      const pm = activePluginManager ?? resolvePluginManager(ctx);
      let info;
      if (typeof pm?.listVersions === "function") {
        try {
          const raw = await pm.listVersions(PACKAGE, {});
          const list = unwrap(raw, "pluginManager.listVersions")?.value;
          if (list === void 0) {
            info = { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
          } else if (list.status === "refused") {
            info = {
              status: list.problem === "not-updatable" ? "up-to-date" : "unavailable",
              currentVersion: CURRENT_PLUGIN_VERSION
            };
          } else {
            const installed = typeof list.installed === "string" && list.installed.trim() !== "" ? list.installed.trim() : CURRENT_PLUGIN_VERSION;
            const candidate = pickUpgradableVersion(list.versions, installed);
            if (candidate === void 0) {
              info = { status: "up-to-date", currentVersion: installed };
            } else {
              info = {
                status: "available",
                currentVersion: installed,
                latestVersion: candidate.version,
                canAutoUpdate: typeof pm.updateBundle === "function",
                ...list.registry !== void 0 ? { registry: list.registry } : {},
                source: "plugin-manager"
              };
            }
          }
        } catch {
          info = { status: "unavailable", currentVersion: CURRENT_PLUGIN_VERSION };
        }
      } else {
        info = await fetchNpmLatestVersion();
      }
      cachedUpdate = { at: Date.now(), info };
      return info;
    })().finally(() => {
      if (inFlightUpdate === run) {
        inFlightUpdate = void 0;
      }
    });
    inFlightUpdate = run;
    return run;
  };
  const applyPluginUpdate = (targetVersion, registry) => {
    if (inFlightApply !== void 0) {
      return inFlightApply;
    }
    const run = (async () => {
      const pm = activePluginManager ?? resolvePluginManager(ctx);
      if (typeof pm?.updateBundle !== "function") {
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: "Host pluginManager.updateBundle is unavailable"
        };
      }
      try {
        const raw = await pm.updateBundle(
          PACKAGE,
          targetVersion,
          registry !== void 0 ? { registry } : {}
        );
        const outcome = unwrap(raw, "pluginManager.updateBundle")?.value;
        if (outcome === void 0) {
          return {
            ok: false,
            restartRequired: false,
            cancelled: false,
            version: targetVersion,
            error: "pluginManager.updateBundle returned no result"
          };
        }
        const application = outcome.result?.application;
        if (application === "cancelled") {
          return {
            ok: false,
            restartRequired: false,
            cancelled: true,
            version: targetVersion
          };
        }
        if (application === "applied" || application === "restart-required") {
          const nextVersion = outcome.to || targetVersion;
          cachedUpdate = void 0;
          inFlightUpdate = void 0;
          return {
            ok: true,
            restartRequired: true,
            cancelled: false,
            version: nextVersion
          };
        }
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: messageOf(outcome.result?.error) || `Update ${String(application ?? "failed")}`
        };
      } catch (error) {
        return {
          ok: false,
          restartRequired: false,
          cancelled: false,
          version: targetVersion,
          error: messageOf(error) || "Update failed"
        };
      }
    })().finally(() => {
      if (inFlightApply === run) {
        inFlightApply = void 0;
      }
    });
    inFlightApply = run;
    return run;
  };
  const buildActions = () => ({
    t,
    describe: (ref) => readCredential(ctx, ref),
    setKey: async (ref, value) => {
      unwrap(await credentialsSeam(ctx).set(ref, value), "credentials.set");
    },
    clearKey: async (ref) => {
      unwrap(await credentialsSeam(ctx).unset(ref), "credentials.unset");
    },
    subscribeCredentialChanges: (listener) => {
      credentialListeners.add(listener);
      return () => {
        credentialListeners.delete(listener);
      };
    },
    subscribeStatusRemote: (listener) => {
      statusRemoteListeners.add(listener);
      return () => {
        statusRemoteListeners.delete(listener);
      };
    },
    getConfigForms: () => activeConfigForms,
    subscribeConfigForms: (listener) => {
      configFormsListeners.add(listener);
      return () => {
        configFormsListeners.delete(listener);
      };
    },
    loadStatus,
    verifyConnection,
    isStatusReady: () => (activeStatusRemote ?? resolveStatusRemote(ctx)) !== void 0,
    isVerifyReady: () => typeof (activeStatusRemote ?? resolveStatusRemote(ctx))?.verify === "function",
    checkPluginUpdate,
    applyPluginUpdate,
    subscribePluginManager: (listener) => {
      pluginManagerListeners.add(listener);
      return () => {
        pluginManagerListeners.delete(listener);
      };
    }
  });
  const RowConfigPage = (props) => /* @__PURE__ */ React.createElement(ApiKeyCard, { ...props, primitives });
  const BundleConfigPage = (props) => /* @__PURE__ */ React.createElement(ApiKeyCard, { ...props, view: "page", primitives });
  const SettingsPage = (props) => /* @__PURE__ */ React.createElement(AnySearchSettingsSection, { ...props, primitives });
  const DetailBadge = (props) => /* @__PURE__ */ React.createElement(PluginDetailBadge, { ...props, primitives });
  ctx.slots.inject(
    "plugins.row.config",
    () => ctx.slots.register(
      {
        name: "plugins.row.config",
        key: ROW_KEY,
        locale: NS,
        inject: buildActions
      },
      RowConfigPage
    )
  );
  ctx.slots.inject(
    "plugins.bundle.config",
    () => ctx.slots.register(
      {
        name: "plugins.bundle.config",
        key: PACKAGE,
        locale: NS,
        inject: buildActions
      },
      BundleConfigPage
    )
  );
  ctx.slots.inject(
    "plugins.detail.badge",
    () => ctx.slots.register(
      {
        name: "plugins.detail.badge",
        id: `${PACKAGE}.status-badge`,
        order: 10,
        locale: NS,
        inject: buildActions
      },
      DetailBadge
    )
  );
  ctx.slots.inject(
    "settings.section",
    () => ctx.slots.register(
      {
        name: "settings.section",
        id: "anysearch",
        order: 40,
        label: () => t("nav"),
        locale: NS,
        inject: buildActions
      },
      SettingsPage
    )
  );
}
      return module.exports;
    }
  });
})();
//# sourceMappingURL=row-page.js.map
