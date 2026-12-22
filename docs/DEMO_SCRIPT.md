# Demo script (3 minutes)

**Before you start:** open the site once to wake the server. Bookmark `/demo`, `/review`, `/studio` and `/evaluation`. Say that all data is synthetic and that demo clips use a mock recogniser.

| Time | Show | Say |
|---|---|---|
| 0:00 | Landing page | "A missing number is easy to fix on site, and costly after everyone leaves. Cairn asks before they leave." |
| 0:20 | Worker app. Type `lambai barah meter, chaudai teen meter, gehrai bees centimeter` | "One sentence, three answers. It reads each one back." |
| 0:45 | Type `nahi, lambai chaudah meter` | "A correction works like normal speech. The old value stays in the trail." |
| 1:00 | Type `dhalai kar dein kya?` | "It will not answer this. The site engineer gets the exact question." |
| 1:15 | Stress lab: blurred photo, then contradiction | "It rejects a photo nobody could read, and shows its arithmetic when values disagree." |
| 1:45 | Reviewer console: click a value | "Every fact opens the words or photo behind it." |
| 2:05 | Verify the audit trail, then download the proof file | "This can be checked without our server." |
| 2:20 | Pack Studio: paste a checklist | "A new task needs a new pack, not new code." |
| 2:40 | Evaluation page | "On 60 unseen sentences: 86% of values right, 2 wrong, 9 of 10 expert questions caught. Every failure is listed." |

## Likely questions
- **Is it accurate on real speech?** Not measured yet. Our scores are for typed text.
- **Isn't this what Sitemate does?** It overlaps. We tie each value to exact words, handle everyday Hindi quantities, and allow offline checking.
- **What if the model is wrong?** No model is needed. If one is connected, it can only point at words that were really said.
- **What did it get wrong?** It missed "the props are bending", because that is a statement and not a question. It also forwards too many harmless questions.
- **Does it approve work?** Never.
