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

## Other push exercises

Shoulder press, lean-away lateral raise and overhead triceps extension each have their own small random forest with the same six inputs and settings. The bench press model, its data and its results above are unchanged.

| File | What it is |
|---|---|
| `labels_push.json`, `landmarks_push/` | Labels and landmarks of 19 tutorial clips (16 people, 48 reps) |
| `extract_push.ts` → `push_dataset.csv` | Training table |
| `train_push_models.ipynb` | Training and test notebook (written by `make_push_notebook.py`) |
| `evaluate_push.ts` → `evaluation_push.csv` | The whole app engine on every clip, using models that never saw that person |

Results on unseen people (leave-one-person-out):

| Exercise | Phase accuracy | Bench model, not retrained | Reps found / true | Clips with exact count |
|---|---|---|---|---|
| Shoulder press | 1.000 | 0.938 | 10 / 10 | 8 of 8 |
| Lateral raise | 1.000 | 0.826 | 15 / 15 | 6 of 6 |
| Overhead extension | 0.960 | 0.836 | 23 / 23 | 3 of 5 |

For overhead extension the total matches only because one clip has a rep too many (12 of 11) and another a rep too few (4 of 5). Four of the eight shoulder press clips contain no full rep; there the correct count is 0.

Limits:

- Five or six people per exercise. 1.000 means the two phases look very different in these clips, not that the model is perfect. Frames between the phases are not labelled and not scored.
- All clips show correct form. The mistake warnings were never tested on real mistakes. Their limits were set on these same reps, so few false warnings here is expected.
- In a press or extension, hands below the shoulders never count as the top. This was added after full videos counted dumbbells resting on the thighs as reps, so it has not been tested on new videos.
- Overhead extension should be filmed from the side. From the front the head hides the hands, and 3 of 7 reps got a false warning.
- The clips were labelled by one rater with AI help and must be checked by the author.
