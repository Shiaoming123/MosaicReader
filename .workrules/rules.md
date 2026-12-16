# MosaicReader checks

- Start with the affected platform and release tag. Verify the source SHA before reusing a build. The local gate checks the contract and cropped grid detection, including rejection of blank input.
- For browser changes, follow the affected suites in [browser evaluation](../docs/browser.md). For desktop engine changes, use [Windows regression tests](../tests/README.md) and the [native build matrix](../.github/workflows/desktop.yml). Record unavailable platforms explicitly.
- On macOS and Linux verify startup and exact recovery of the package sample. Keep independent-font evaluation separate. Record the font, rendering backend, grid and platform with any accuracy claim.
- Before publishing, compare the tag and CI revision, check each archive's executable and sample, then verify the uploaded digests and both README links.

## Knowledge workflow

For relevant work, check `node scripts/recheck.mjs index`. When authorized, use `node scripts/knowledge.mjs recent` and `node scripts/knowledge.mjs discover MosaicReader`. For cross-device questions check `node scripts/handoff.mjs list` when registered. Missing access means coverage is unknown.

At closeout, compare verified findings and explicit decisions with prior entries. With continuing authorization and a bound writable inbox, use the skill's `capture` format for new, reusable evidence only. Include scope, version, source and limitations. Confirm by reading back. Otherwise keep a local candidate and report the blocker. Never publish private paths, credentials, screenshots, raw conversations or logs. Do not change sharing settings.
