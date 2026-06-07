# Contributing to cloudflare-photo-gallery

Thank you for your interest in contributing. This guide covers everything you need to
get started: running the project locally, writing tests, and submitting a pull request.

## Table of Contents

- [Development Setup](#development-setup)
- [Running Tests](#running-tests)
- [Code Style](#code-style)
- [Submitting a Pull Request](#submitting-a-pull-request)
- [Reporting Issues](#reporting-issues)
- [Using Claude Code](#using-claude-code)

---

## Development Setup

You do not need a live Cloudflare account to run the tests or modify the frontend.

**Requirements:**
- Node.js v18 or higher
- npm

```bash
git clone https://github.com/dionysis123/cloudflare-photo-gallery.git
cd cloudflare-photo-gallery
npm install
npm test          # Verify everything works before you start
```

For changes to the Worker or a full deployment, you will also need:
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/): `npm install -g wrangler`
- A free [Cloudflare account](https://cloudflare.com)

Run `./setup.sh` for the full interactive setup walkthrough.

---

## Running Tests

```bash
npm test                  # Run all tests once
npm run test:watch        # Watch mode — re-runs on file changes
npm run test:coverage     # Coverage report (worker/src is instrumented)
```

The test suite uses [Vitest](https://vitest.dev/) with jsdom and covers:

| File | What it tests |
|---|---|
| `tests/worker.test.js` | Worker API routes, auth, CRUD, upload, AI captions |
| `tests/api.test.js` | Public API client (`js/api.js`) |
| `tests/lightbox.test.js` | Lightbox keyboard, swipe, and touch behavior |
| `tests/nav.test.js` | Navigation and mobile menu |

**All tests must pass before submitting a pull request.** If you add a new feature,
add tests for it. If you fix a bug, add a regression test.

---

## Code Style

This project uses plain JavaScript (ES modules) with no build step for the frontend.

**General rules:**
- No transpiler, no bundler, no TypeScript — keep it vanilla
- `import`/`export` for the Worker (`type: "module"` in package.json)
- Browser JS files are plain scripts loaded with `<script src="...">` — no module syntax in the frontend
- Prefer `const` and `let` over `var`
- Keep functions small and focused; add a comment if the intent is not obvious
- No external runtime dependencies — the Worker uses only Cloudflare built-ins and the Node.js `crypto` compatibility layer

**Worker-specific:**
- All routes are in `worker/src/index.js` — keep the routing logic in `adminRouter()`
- Validate all user input before touching D1 or R2
- Return JSON consistently using the `json()` helper
- Use `isValidId()` for any gallery or image ID from the URL

**Tests:**
- Name tests descriptively: `it('throws on non-ok response', ...)`
- Group with `describe()` by function or feature
- Mock `fetch` and Cloudflare bindings; do not make real network calls in tests

---

## Submitting a Pull Request

1. **Fork** the repository and create a branch from `main`:
   ```bash
   git checkout -b feature/my-feature
   ```

2. **Make your changes.** Keep commits focused — one logical change per commit.

3. **Run tests** and make sure they all pass:
   ```bash
   npm test
   ```

4. **Push** your branch and open a pull request against `main`.

5. In your PR description, include:
   - What problem this solves or feature this adds
   - How you tested it
   - Any manual verification steps a reviewer should follow

**PR checklist:**
- [ ] `npm test` passes with no failures
- [ ] New behavior is covered by tests
- [ ] No secrets, credentials, or personal data in the diff
- [ ] `worker/wrangler.toml` still has placeholder values (not your real resource names)

---

## Reporting Issues

Use the GitHub issue templates:

- **Bug report** — something is broken; include steps to reproduce
- **Feature request** — something you'd like to see added

Before filing: check the [existing issues](https://github.com/dionysis123/cloudflare-photo-gallery/issues)
and the [SETUP.md](SETUP.md) troubleshooting section first.

---

## Using Claude Code

This project ships with a `CLAUDE.md` that gives Claude Code full context — architecture,
commands, key files, and configuration. If you use Claude Code, it will read this file
automatically when started in the project directory.

```bash
npm install -g @anthropic-ai/claude-code
claude
```

Claude Code is particularly useful for:
- Understanding the Worker routing (`worker/src/index.js`)
- Writing new tests alongside implementation
- Debugging D1 queries or R2 upload issues
