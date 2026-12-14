# Contributing to dqGrid

## Source and generated files

The source of truth for the JavaScript engine is `src/dqgrid-core.js`, and the tracked Python package source is `python/`. Do not hand-edit generated core files in `dist/` or copied Python assets. Run:

```bash
npm install
npm run build
npm test
```

For Python changes, run:

```bash
python -m unittest discover -s tests/python -p 'test_*.py'
python -m build --outdir .tmp-python-dist python
python -m twine check .tmp-python-dist/*
```

The build uses esbuild. The test suite covers version consistency, CommonJS, security regressions, prototype-like grouping/pivot keys, remote request races, compatibility preflight, jQuery non-conflict, 1M-row smoke behavior, and Chromium E2E.

The clean-install gate is run with:

```bash
npm run test:clean-install
```

PHP bridge changes must also pass:

```bash
composer validate --strict --no-check-publish
php -l integrations/php/dqGrid.php
php tests/php-bridge.test.php
```

## Pull requests

Describe the user-visible behavior, security impact, compatibility impact, and test commands used. Update `CHANGELOG.md`, `README.md`, or `llms.txt` when the public API or release workflow changes. Do not publish npm or Composer artifacts from an unreviewed local change.
