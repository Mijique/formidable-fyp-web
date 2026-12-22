# Rep phase model

MediaPipe finds the body. The model trained here decides whether the arms are at the **top** or the **bottom** of the press, and the app counts reps from that.

## Train in Google Colab
1. Open https://colab.research.google.com, then File > Upload notebook > `train_phase_model.ipynb`.
2. Runtime > Run all. When asked, choose `rep_phase_dataset.csv` and `labels.json`.
3. Download `phaseModel.json` from the Files panel and put it in `web/src/ai/`. Put `heldout.csv` in this folder.

## Files
| File | What it is |
|---|---|
| `clips.txt` | How the 25 clips were cut from the tutorial videos: id, video, start (s), length (s), crop |
| `landmarks/` | MediaPipe landmarks of each clip, 10 frames per second (no images) |
| `labels.json` | Phases and true rep counts, labelled by eye |
| `extract.ts` | Landmarks to `rep_phase_dataset.csv`, using the app's own feature code |
| `make_notebook.py` | Writes the notebook; `--run` also runs its code on this computer |
| `evaluate.ts` | Tests the whole app engine; writes `evaluation.csv` |
| `baselineRepCounter.ts` | The first rep counter (fixed 160° rule), kept for comparison |

## Results
Every person is tested by a model that never saw them (17 people or sources, 25 clips, 1283 labelled frames).

| Model | Accuracy | F1 |
|---|---|---|
| Fixed rule, elbow > 160° | 0.534 | 0.217 |
| Logistic regression | 0.746 | 0.769 |
| Decision tree | 0.836 | 0.824 |
| **Random forest (used)** | **0.850** | **0.841** |

| Rep counting, 58 true reps | First engine | With the model |
|---|---|---|
| Clips with the exact count | 1 of 25 | 18 of 25 |
| Mean error per clip | 2.04 reps | 0.36 reps |

Correct-form reps with at least one warning: 35 of 36 with the first limits, 18 of 36 with the calibrated limits.

## Limits of the evidence
- The videos are internet tutorials, one rater made the labels, and 25 clips are few.
- The clips were chosen because the reps are visible. Clips with cuts or talking do worse.
- Changing the forest's random seed moved the exact count between 17 and 18 clips.
- Depth, lowering time and lockout limits were set on the same 36 correct reps they are reported on. With limits set without the tested person, each one wrongly flags about 11-14% of correct reps.
- No clip clearly shows a shallow rep, a missing lockout or a fast drop, so how well the app **catches** those is not measured.
- Elbow flare from the side: all 4 flared reps (2 videos) were caught, but 7 correct reps were flagged too, all in incline clips filmed at an angle. From the foot end the model could not tell flared elbows from tucked ones, so the app no longer checks flare there.
- Clip I7c fails completely: MediaPipe reads the arms wrongly because the head and shoulders are hidden.
