# Releasing to npm — runbook

A merge into `main` whose title starts with `fix:` or `feat:` publishes the next version by itself: the `release` job of `.github/workflows/ci.yml` runs semantic-release once `test` and `security` pass. Nothing is published by hand.

## What 0.28.1 fixes

1. **`npx verification-layer …` starts again.** 0.28.0 went from one program to three (`vlayer`, `vlayer-ci`, `vlayer-upload`) and none has the package’s name, so npx stopped with “could not determine executable to run”. There is now a fourth name, `verification-layer`, for the same program as `vlayer`. `tests/entry-point.test.ts` keeps it that way.
2. **`--version` and the HTML report say the real version** (#47). Both said 0.2.0.
3. **The README** calls the scanner by its name, not vlayer, and only teaches commands that exist.

## The exceptions of the self-scan

`gate` stops every pull request when an exception in `.vlayerrc.json` expires, and 20 of the 22 had: one on December 6, 2026, the rest on December 19. What they cover was reviewed again: the scanner’s own patterns, fix templates, report text, demo data and Stripe sessions. None is a real problem, and this change adds none. Simón Franco renewed them until June 30, 2027, when they need another review.

The local pre-commit check never let anything through: the scan ends with 1 when it finds anything critical, acknowledged or not, and husky stops there. Now the scan’s own count decides. It passes with nothing open, and it still stops a commit with a social security number in it.

## npm takes the release from GitHub, without a token

npm write tokens last 90 days at most, and npm’s documentation says they stop publishing in January 2027. So `ci.yml` no longer reads `NPM_TOKEN`, and npm has to know this workflow. Once, signed in on npmjs.com, in the settings of `verification-layer`, add a trusted publisher:

| Field | Value |
|---|---|
| Publisher | GitHub Actions |
| Organization or user | `Francosimon53` |
| Repository | `verification-layer` |
| Workflow filename | `ci.yml` |
| Environment | empty |
| Allowed actions | `npm publish` |

npm drops a new setup that has not published within 2 days, so add it right before a release.

### 0.28.1 waits for this

The fix reached `main` before npm knew the workflow. Its message says `[skip ci]`, so that the release would not run, fail and open an issue. Once the publisher is added, merge any small change into `main`: semantic-release reads every commit since `v0.28.0`, finds the `fix:` and publishes 0.28.1. Then delete this section.

## Check a release

```bash
npx --yes verification-layer@latest --version
node scripts/audit-published.mjs
```

## When it does not publish

| What the run says | Why |
|---|---|
| `release` was skipped | `test` or `security` failed. `security` stops at any high or critical advisory: `npx npm@11 update <package>`, because npm 10 fails on this lockfile |
| `ENONPMTOKEN`, or the token exchange failed | The trusted publisher is missing, expired, or does not match the table above |
| “There are no relevant changes” | The title of the merge does not start with `fix:` or `feat:` |

To go back: `npm dist-tag add verification-layer@<good version> latest`, then `npm deprecate verification-layer@<bad version> "<why>"`.
