# First-visit clarity verification — 3 December 2026

## Chart labels

The shared score-history charts now name what is counted, label the score axis, and explain bar height in ordinary language. Debate-page counts are larger, with a specific limitation when only one assessment is available. The Craig–Nugent example still contains 30 and 1 assessments. Desktop and phone browser checks independently reconstruct every bar count from the published records and check the shared height scale, accessibility, and page width. Manual desktop and phone inspection confirmed readable labels.

## Biggest-gap summary

The Dillahunty–Ten Bruggencate page has one short sentence per side, including the stronger-scoring side’s unresolved weakness. Both sentences summarize the first published overall weakness for that side; the complete original commentary remains available. The browser test pins those source passages so a later revision requires review of the short summaries. The same summary is present without JavaScript, and both versions link to the full commentary.

This is a reviewed reading aid for the example in the feedback, not an automatic claim that the lowest score or largest numerical difference identifies the most important weakness. No assessment, score, quote, ordering, or feed data changed.

## Source-link test

[The five-second protocol](first-visit-source-links.md) and [blank results sheet](first-visit-source-links-results.csv) are ready for first-time visitors. No participants have been recruited or tested. The automated browser check verifies the full-video button, a quoted contribution’s timestamp, opening in another tab, and the no-JavaScript source link. It substitutes a test response for YouTube; this verifies navigation, not video availability or human discovery.

## Checks and existing limitation

The full local site run passed 67 of 68 browser checks. The remaining failure was a stale macOS Backend screenshot showing wording predating the already-published clarity changes. After visual review and refreshing that single reference image, all five focused checks passed (the four new checks plus that screenshot). No screenshot thresholds were loosened. The protected pull request runs the full suite again.

All 43 standalone-workflow tests and all 16 Cloudflare-package/publication-language tests passed. The public package built successfully, the design and public-route validators passed, and all 885 generated files validated. Only the Dillahunty–Ten Bruggencate HTML changes content; other regenerated HTML changes asset versions. Published assessment data and the feed remain byte-for-byte unchanged.

An additional `node scripts/validate-debates.mjs` audit reports a pre-existing historical-file mismatch for debate 254: `docs/assessment-standalone-team-debate-v1.md` was edited in PR #187 after its original bytes were recorded in the team assessment. The current file on `origin/main` hashes to `9e6b4380034be3c80d48a696f55103c8009e331bfcbf5d4116ec3d8761ad4b2d`; the recorded hash, `d53f52509dbe1c406880874a7cf0c4b1832809c6be2b0b4cd6debe4bb83f433f`, matches the file before #187. This change does not modify that guide, assessment, validator, or recorded evidence. Resolving that historical archive discrepancy is separate from this visitor-interface change; the check has not been disabled or weakened.
