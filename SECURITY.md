# Security Policy

## Reporting a vulnerability

If you discover a security vulnerability in dsh-model-search, please report it privately via GitHub Security Advisories:

https://github.com/HeathHe/dsh-model-search/security/advisories/new

Please do **not** open a public issue for security vulnerabilities.

## Supported versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | ✅        |

## Security considerations

This plugin is a UI enhancement for the DeepSeek Harness Web GUI. It adds a search box to the model switcher dropdown. Key points:

- **No server-side code**: the plugin runs entirely in the browser as a client-side module.
- **No network requests**: all filtering is done locally against the model list already loaded by the host application.
- **No data collection**: the search query is ephemeral and never persisted or sent anywhere.
- **Derived bundle**: `lib/client.js` is generated from the official `@deepseek-ai/dsh-client-ui-model-selection` bundle. We pin the upstream version in `devDependencies` and verify patch anchors at build time.