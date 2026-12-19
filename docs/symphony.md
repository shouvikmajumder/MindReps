# Symphony operator guide

Symphony is an optional development tool. The web app does not depend on it. Review [the upstream preview](https://github.com/openai/symphony/tree/main/elixir) and WORKFLOW.md before use. Unattended workers have network access and can publish code. Use a trusted checkout and a dedicated environment without application secrets. A workspace is not a security boundary.

## Pilot prerequisites

- Merge the reviewed setup PR first. New issue workspaces clone main. Use Node 22, npm, Git with push access to MindReps, an authenticated Codex CLI and the official standalone Symphony executable installed as ~/.local/bin/mindreps-symphony.
- Verify the release checksum before installing. The macOS ARM64 nightly used at setup had SHA-256 `96cea8e769bd5225c2b5a26abca3dd3368bd769d5c045917f4cc078d1f86dc40`. Nightly artifacts can change.
- Use a dedicated fine-grained GitHub token scoped to this repository. The tracker needs issue and pull request access. Git push uses separately configured Git credentials. Keep tokens out of chat, the repo, Vite settings and shell command history.
- Run `node --test scripts/verify-issue.mjs`, `npm test` and `npm run build`. Check the backlog for unexpected ready labels.

## Manual operation

The launcher is opt-in. Run `bash scripts/start-symphony.sh` with the explicit acknowledgement argument required by the upstream CLI after reviewing its warning. It accepts GITHUB_TOKEN from the process environment or prompts privately in the terminal. No token file is needed. The process stays in the foreground. Stop with Ctrl-C. Logs and isolated clones live under ~/.local/share/mindreps.

Only mark an issue ready after checking its full contents and dependencies. Remove backlog and add symphony-ready. The tracker polls every 30 seconds. The before-run check separately verifies that the public issue is open, labeled and authored by shouvikmajumder. It fails closed on API errors. The public check uses unauthenticated GitHub requests and can hit rate limits.

Start with issue #1 only. Confirm one workspace named GH-1, a test-only change, passing checks and a draft PR. The worker should replace symphony-ready with in-review or blocked. Remove symphony-ready manually to stop dispatch if necessary. Review changes before merging. A merge closes the linked issue. For rework, review the revised requirements, remove the prior status and reapply symphony-ready. Keep concurrency at one until the pilot passes.
