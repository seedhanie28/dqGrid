# Security Policy

## Supported release line

Security fixes target the current `2026.12.12` release line. Users should keep the JavaScript, Python, and PHP bridge artifacts from the same release together.

## Reporting a vulnerability

Please report security issues privately through [GitHub Security Advisories](https://github.com/seedhanie28/dqGrid/security/advisories/new). Include the affected package/platform, version, reproduction steps, and impact. Do not disclose an exploitable proof of concept publicly before a fix is available.

## Security expectations

- Treat remote endpoint data as untrusted and validate it server-side.
- Use HTTPS for remote AJAX endpoints and CDN assets.
- Keep jQuery and the host framework updated within the supported range.
- Do not render untrusted values through custom `column.render` functions without escaping them.
