# Decisions

| # | Decision | Why |
|---|---|---|
| 1 | Raw audio is deleted after transcription. Playback exists only if the worker opts in | Data minimisation conflicts with an always-on audio player, and privacy wins |
| 2 | Mock ASR answers only known fixtures | A canned transcript for a real recording would be fabricated evidence |
| 3 | The browser records WAV | No ffmpeg needed, and the server can measure noise directly |
| 4 | Reviewer access uses one passcode from the environment. Session IDs are unguessable | Lightest protection that is honest for a prototype. Not a replacement for user accounts |
| 5 | The audit chain is described as tamper-evident against a printed or exported hash | Whoever controls the database could rebuild the whole chain |
| 6 | `rollup` is replaced by its official WASM build | Windows Application Control blocks the unsigned native file on the dev machine. Works everywhere |
| 7 | Playwright uses 3 workers | At the default worker count, page loads hung on the dev machine. 2 to 4 were reliable |
| 8 | The comparison credits competitors | Sitemate documents confidence flags, human-only fields and an audit trail, so claiming nobody does this would be false |
| 9 | API supports Python 3.11 and 3.12 | 3.12 locally, both tested in CI |
