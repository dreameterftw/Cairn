# Evaluation

Run from `apps/api`:

```bash
python ../../eval/run_eval.py
```

It sends every sentence through the real API and rewrites [RESULTS.md](RESULTS.md) and `results.json`, which feeds the `/evaluation` page.

| File | Contents |
|---|---|
| `holdout.yaml`, `holdout_phrases.yaml` | 60 sentences and 20 number phrases. **Judge Cairn by these** |
| `fixtures.yaml`, `phrases.yaml` | Development sentences, used to fix bugs |
| `blind_rounds.json` | First-run scores of two earlier sets, before their failures were fixed |
| `baseline.py` | A keyword followed by the next digits |

## How the held-out set stayed blind
1. The engine was frozen in commit `3cb449d`.
2. A separate AI agent wrote the sentences. It saw the two task packs, including their guard phrases, and the general rules in `CLAUDE.md`. It did not see the engine or earlier sentences.
3. The set was run once, and none of its failures were fixed.

One bug found later, while checking the demo script, was fixed: "nahi, 14" could be stored as the location. Every held-out count was the same before and after that fix.

An earlier replacement set was discarded as held-out data, because it was written alongside the fix it was meant to test. It is now development data.

If you tune the engine on the held-out sentences, move them to development and get a new set.

## Limits
- Every sentence is synthetic and typed. Nobody else has checked the labels.
- The set is small: one expert question more or less moves that score by 10 points.
- Speech recognition has not been run, so there is no word error rate.
