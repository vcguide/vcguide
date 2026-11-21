# gh-actions

An [agent skill](https://skills.sh) that keeps AI coding agents up to date on GitHub Actions best practices — current action versions, caching, security, and common patterns.

## Why?

- LLMs frequently generate workflows with outdated action versions (`v2`, `v3`)
- Security mistakes like expression injection and missing permissions are common
- Built-in caching support in setup actions is often overlooked
- Concurrency, matrix strategies, and reusable workflows are underused

## Install

```bash
npx skills add retlehs/gh-actions
```

Supports Claude Code, Cursor, Codex, and [30+ other agents](https://github.com/vercel-labs/skills#supported-agents).
