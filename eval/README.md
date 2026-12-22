# Evaluation

Run from `apps/api`:

```bash
python ../../eval/run_eval.py
```

It sends every sentence through the real API and rewrites [RESULTS.md](RESULTS.md) and `results.json`, which feeds the `/evaluation` page.

| File | Contents |
|---|---|
| `holdout.yaml`, `holdout_phrases.yaml` | 100 sentences and 30 number phrases. **Judge Cairn by these** |
| `fixtures.yaml`, `phrases.yaml` | Development sentences, used to fix bugs |
| `blind_rounds.json` | First-run scores of four earlier sets, before their failures were fixed |
| `baseline.py` | A keyword followed by the next digits |

## How the held-out set stayed blind
1. The engine was frozen in commit `2cb1f7b`.
2. A separate AI agent wrote the sentences. It saw the two task packs, including their guard phrases, and the general rules in `CLAUDE.md`. It did not see the engine or earlier sentences.
3. The set was run once, and none of its failures have been fixed. A later fix for speech left every held-out count unchanged.

This is the fifth round. After each earlier round we fixed the failures, then moved those sentences to development. Round 4 also exposed a crash, which counted as a failure in its score. One other set was discarded before use as held-out data, because it was written alongside the fix it was meant to test.

If you tune the engine on the held-out sentences, move them to development and get a new set.

## Speech
`run_speech.py` sends WAV files through the real API and scores both the words and the recorded values.

```bash
python ../../eval/record_speech.py                     # record the sentences yourself, in a browser
python ../../eval/run_speech.py ../../eval/speech/recordings --save NAME --about "who spoke"
```

`speech/make_clips.ps1` makes the English clips with voices built into Windows. Those voices garble Hindi, so we do not report their Hindi scores. Your own recordings stay on your computer.

## Limits
- Every sentence is synthetic and typed. Nobody else has checked the labels.
- The set is small: one expert question more or less moves that score by about 6 points.
- Hindi speech has not been measured.
