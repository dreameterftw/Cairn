# Decisions

| # | Decision | Why |
|---|---|---|
| 1 | Raw audio is deleted after transcription. Playback exists only if the worker opts in | Data minimisation conflicts with an always-on audio player, and privacy wins |
| 2 | Mock ASR answers only known fixtures | A canned transcript for a real recording would be fabricated evidence |
| 3 | The browser records WAV | No ffmpeg needed, and the server can measure noise directly |
| 4 | Reviewer access uses one passcode from the environment. Session IDs are unguessable | Lightest protection that is honest for a prototype. Not a replacement for user accounts |
| 5 | The audit chain is described as tamper-evident against a printed or exported hash | Whoever controls the database could rebuild the whole chain |
| 6 | `rollup` is replaced by its official WASM build | Windows Application Control blocks the unsigned native file on the dev machine. Works everywhere |
| 7 | Playwright uses 3 workers | More workers made page loads hang on the dev machine |
| 8 | The comparison credits competitors | Sitemate documents confidence flags, human-only fields and an audit trail, so claiming nobody does this would be false |
| 9 | API supports Python 3.11 and 3.12 | 3.12 locally, both tested in CI |
| 10 | Trust, issues and statuses are recomputed on every read, never stored | A stored verdict could go stale or be edited. Pure functions are easy to test |
| 11 | A new value without "nahi" or the Fix button conflicts with the old one | Silent overwriting would hide a repeated measurement that disagrees |
| 12 | "Kal" is always asked about | It means both yesterday and tomorrow |
| 13 | A missing photo or value can be sent only after the worker acknowledges the gaps | People do have to leave a site. The gap stays visible to the reviewer |
| 14 | "Ask the expert" forwards every question | Cairn is not a question-answering bot, so an unmatched question must not get an answer |
| 15 | The optional model returns quotes, not values | Our parser reads the value from the quote, so a model cannot introduce a number |
| 16 | Each session stores the pack it started with | Editing a pack must not change old records |
| 17 | Demo sessions always use the mock recogniser and skip cross-record photo checks | The demo replays the same labelled fixtures many times |
| 18 | Rejected photos are not stored, only their measurements | Data minimisation |
| 19 | No browser speech captions | Browser speech recognition sends audio to a cloud service, and interim text could be mistaken for the record |
| 20 | Original photo files are uploaded, not resized copies | Resizing in the browser strips the date and location. The cost is a larger upload |
| 21 | Browser tests run without tracing | Tracing with full-page phone screenshots caused timeouts on the dev machine |
| 22 | A question sent to an expert is never stored as a text answer | Found in a screenshot: "is it safe to start?" had been saved as the site name |
| 23 | The OCR extra holds OpenCV below version 5 | RapidOCR pulls in opencv-python 5, which has no face detector and broke the server |
| 24 | Offline work is stored on the phone and judged only by the server later | Two copies of the rules, one in the browser, could disagree |
| 25 | Browser tests also run in CI, without retries | Local connections on the dev machine stall at random, so CI gives the dependable result |
| 26 | Anything shaped like a question goes to a person | Phrase lists caught only 36% of expert questions in the second blind round. The cost is more harmless questions forwarded |
| 27 | A separate AI agent wrote the final held-out sentences | Sentences written by the engine's author had leaked into the rules |
| 28 | Failures from the newest blind run are published before any fix. Fixed sentences become development data | Otherwise the published scores would describe a different engine |
| 29 | The offline verifier shares no code with the API | A shared bug would otherwise hide itself |
| 30 | Hugging Face Spaces is not used | Docker Spaces now need a paid plan |
| 31 | A sentence reporting danger stores no measurements | "Ek mazdoor ke sir se khoon" was once read as a crew of one |
| 32 | The danger screen offers a 112 call before the report form | A report may wait hours for a reviewer, or for a connection |
| 33 | Spelling rules are loose for Hindi loan words | Speech recognisers spell "filter" and "pressure" many ways |
| 34 | Insights never show workers | The aim is to fix checklists and training, not to rank people |
| 35 | Recordings go to Whisper as samples, read by our own WAV code | The bundled audio library was incompatible, so every real recording failed |
| 36 | Whisper is given the task's field names, never numbers | It heard "width" as "with". Hinting numbers could invent values. Used for English only, because the hints made Hindi worse |
| 37 | Hindi was scored on one person's recordings, and only scores are published | The English voices on the dev machine garble Hindi. A voice is personal data |
| 38 | When speech recognition repeats itself, the worker is asked again | One rambling clip would have stored a slump of 1. This costs some correct Hindi values |
| 39 | Hindi uses its own speech model, Collabora's (CC BY 4.0) | On the same recordings it got 8 of 10 Hinglish values. The general model got 1 |
| 40 | The tampering demo alters a copy in memory, on demo records only | The check is real, and stored events are never touched |
| 41 | Words appear while speech is being read, but values wait for the checks | The wait feels shorter, and nothing unverified looks final |
| 42 | Badges show "Checking", never an early "Verified" | A tick that might be taken back would break the promise |
| 43 | Example records load only when `SEED_DEMO` is on and the server is empty | A demo needs content. Real servers must never get any |
| 44 | Photos use the phone's own camera by default | A live preview in the browser loses the photo's date and location |
| 45 | Motion handles scroll effects, so GSAP is not used | One library is enough, and pages stay light |
| 46 | The facts table is not virtualised | Packs have tens of items, not thousands |
| 47 | The painting is hosted with the site and credited | It is CC0 at The Met. Loading it from elsewhere would share visitors' addresses |
| 48 | The website passes `/api` calls to the API server | One address, no CORS setting to copy, and fewer round trips |
| 49 | On computers the worker app shows the question beside the whole checklist, with a typing box | A stretched phone screen wasted the space, and people at a desk type |
