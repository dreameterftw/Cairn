# Demo script (3 minutes)

**Before you start:** open https://cairn-virid-phi.vercel.app a minute early to wake the server, and sign in to the reviewer console. Bookmark `/demo`, `/review`, `/studio` and `/evaluation`. Say that all data is synthetic and that demo clips use a mock recogniser.
 
| Time | Show | Say |
|---|---|---|
| 0:00 | Landing page | "A missing number is easy to fix on site, and costly after everyone leaves. Cairn asks before they leave." |
| 0:20 | Worker app. Type `lambai barah meter, chaudai teen meter, gehrai bees centimeter` | "One sentence, three answers. It reads each one back." |
| 0:45 | Type `nahi, lambai chaudah meter` | "A correction works like normal speech. The old value stays in the trail." |
| 1:00 | Type `dhalai kar dein kya?` | "It will not answer this. The site engineer gets the exact question." |
| 1:10 | Tap Danger | "In an emergency it offers a 112 call first. Then it tells the office." |
| 1:15 | Stress lab: blurred photo, then contradiction | "It rejects a photo nobody could read, and shows its arithmetic when values disagree." |
| 1:45 | Reviewer console: click a value | "Every fact opens the words or photo behind it." |
| 2:05 | Audit trail: verify, then "Show what tampering looks like" | "Change one entry in a copy and the chain breaks there. The proof file can be checked without our server." |
| 2:15 | Insights | "The office sees what keeps going missing, and can fix the checklist." |
| 2:20 | Pack Studio: paste a checklist | "A new task needs a new pack, not new code." |
| 2:40 | Evaluation page | "On 100 unseen sentences: 85% of values right, 2 wrong, 16 of 18 expert questions caught. Every failure is listed." |

## Likely questions
- **Is it accurate on real speech?** Promising, but barely tested. One person in a quiet room got 8 of 12 values in English and 8 of 10 in Hinglish, with free models on our own PC. No wrong value was stored, because Cairn asks again. It is one voice, so we need a pilot.
- **Isn't this what Sitemate does?** It overlaps. We tie each value to exact words, handle everyday Hindi quantities, and allow offline checking.
- **What if the model is wrong?** No model is needed. If one is connected, it can only point at words that were really said.
- **What did it get wrong?** It missed "mujhe jhatka laga", an electric shock told as a plain statement. That is why there is also a Danger button. It also forwards too many harmless questions.
- **Does it approve work?** Never.
