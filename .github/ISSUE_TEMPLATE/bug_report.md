---
name: Bug report
about: Something is broken — help us fix it
title: "[Bug] "
labels: bug
assignees: ''
---

## What happened?

<!-- A clear description of the bug. What did you expect? What actually happened? -->

## Steps to reproduce

1. Go to '...'
2. Click on '...'
3. See error

## Expected behavior

<!-- What should have happened? -->

## Screenshots or console output

<!-- Paste browser console errors, wrangler tail output, or a screenshot here. -->

## Environment

| Field | Value |
|---|---|
| Component | Frontend / Worker / Admin / Setup |
| Browser (if frontend) | Chrome 124 / Safari 17 / Firefox 125 |
| Node.js version | `node --version` |
| Wrangler version | `wrangler --version` |
| OS | macOS 14 / Ubuntu 22.04 / Windows 11 |

## Relevant configuration

<!-- Which secrets/config are involved? (Do NOT paste actual secret values.) -->
- [ ] `WORKER_URL` is set in `js/api.js`
- [ ] `ADMIN_PASSWORD` secret is set
- [ ] `JWT_SECRET` secret is set
- [ ] `PHOTOS_BASE_URL` secret is set
- [ ] `SITE_ORIGIN` secret is set
- [ ] R2 public access is enabled

## Additional context

<!-- Anything else that might help — recent changes, related issues, etc. -->
