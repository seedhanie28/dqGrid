# Compatibility matrix

This matrix records what is verified by automation and what still needs a dedicated legacy-browser runner.

| Target | Status | Evidence |
|---|---|---|
| Chromium current Playwright | Verified | npm run test:e2e |
| Browser without jQuery | Verified | Loader E2E loads local dist/jquery.min.js |
| Existing jQuery 3.7.1 | Verified | Browser non-conflict E2E |
| Node CommonJS + JSDOM | Verified | npm run test:commonjs |
| jQuery 1.8.x | Pending | Requires a dedicated legacy fixture |
| jQuery 4.x | Pending | Requires a dedicated compatibility fixture |
| Chrome 109 / Windows 7 | Pending | Requires an external legacy-browser runner |
| Internet Explorer 11 | Pending | Requires an external legacy-browser runner |

The advertised compatibility range must not be expanded beyond the verified rows without adding the corresponding test evidence.
