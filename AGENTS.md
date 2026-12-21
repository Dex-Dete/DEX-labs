# Release process (for AI sessions) — MANDATORY, TOP PRIORITY

Every time a change is made to this project — whether a bug fix, new feature, or
anything else — follow this process automatically, without being asked. This is
the #1 priority. Do the feature work first, then immediately run the full
release process below.

## 1. Bump the version
Update `version` in both `package.json` and `package-lock.json`.

## 2. Document the changes
- Add a `# DEX Labs vX.Y.Z - Changes` section to the TOP of `CHANGES.md` with a write-up.
- Add a `## vX.Y.Z (for future sessions)` section to `PROJECT_BRIEFING.md` (right after the newest section at the top) with a short summary + rules for future work.

## 3. Merge every completed change into main automatically

- Handle the entire GitHub workflow for the user every time. Do not stop at a pushed branch, a compare link, an open pull request or a release on a feature branch.
- Fetch origin and tags. Start from current main and check that it includes the latest release. Preserve existing commits and user changes. Use a separate codex/ branch for the task.
- Review the diff, stage only intended project files, run the relevant tests and commit. Push the branch and create or reuse a pull request targeting main.
- For stacked branches from the same task, use a single pull request from the tip when it includes all intended commits. Verify each branch tip by ancestry. Leave unrelated work alone.
- Wait for Windows and Linux CI and required checks to pass. Fix failures and resolve conflicts without discarding changes. Merge the tested head using a merge commit. Never force-push main or bypass repository protections. If an external approval or permission actually blocks the merge, report the precise blocker.
- Fetch origin/main again. Verify every intended commit with `git merge-base --is-ancestor <commit> origin/main`, check the pull request is merged and verify main CI. Fast-forward the local main branch when safe.

## 4. Tag and package the verified merge

- Tag the verified main merge commit as vX.Y.Z and push only that tag. Never move a published tag.
- From that commit, run `node scripts/package-release.js` to build the Windows ZIP and Linux tar.gz from the committed allowlist. Check package.json is at the root and the archives contain no credentials, private data, uploaded documents or local test artifacts.
- Generate SHA256SUMS for both archive basenames and verify the checksums.

## 5. Publish and verify

- Use authenticated GitHub tooling to publish the release from the verified tag with the changelog entry, both archives and SHA256SUMS. Verify the uploaded assets and hashes. Do not expose authentication tokens.
- Delete the temporary local release ZIP after verification. Report the merged pull request, main commit, test results, release link and any outstanding issues.
