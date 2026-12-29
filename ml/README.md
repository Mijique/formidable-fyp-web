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
| Clips with the exact count | 1 of 25 | 21 of 25 |
| Mean error per clip | 2.04 reps | 0.24 reps |

Before the double-count check below, the model gave 18 of 25 clips and 0.36 reps.

Double-count check: the model sometimes wavers and reaches the top twice in one rep. Reaching the top again within 1 second is now the same rep. This removed three reps that never happened. It was added after seeing these clips; any limit from 1 to 1.5 seconds gives the same result, and 0.6 seconds or less changes nothing.

Correct-form reps with at least one warning: 35 of 36 with the first limits, 18 of 36 with the calibrated limits, 14 of 33 with the double-count check (the three missing reps were the false ones).

## Limits of the evidence
- The videos are internet tutorials, one rater made the labels, and 25 clips are few.
- The clips were chosen because the reps are visible. Clips with cuts or talking do worse.
- Before the double-count check, changing the forest's random seed moved the exact count between 17 and 18 clips.
- Using the median elbow flare instead of the maximum was tried and rejected: it removed one false warning but left only 3° between flared reps and the limit.
- Depth, lowering time and lockout limits were set on the same 36 correct reps they are reported on. With limits set without the tested person, each one wrongly flags about 11-14% of correct reps.
- No clip clearly shows a shallow rep, a missing lockout or a fast drop, so how well the app **catches** those is not measured.
- Elbow flare from the side: all 4 flared reps (2 videos) were caught, but 7 correct reps were flagged too, all in incline clips filmed at an angle. From the foot end the model could not tell flared elbows from tucked ones, so the app no longer checks flare there.
- Clip I7c fails completely: MediaPipe reads the arms wrongly because the head and shoulders are hidden.

## Other exercises

Shoulder press, lean-away lateral raise, overhead triceps extension, dumbbell bicep curl and barbell back squat each have their own small random forest with the same six inputs and settings. The bench press model, its data and its results above are unchanged by them.

| File | What it is |
|---|---|
| `labels_push.json`, `landmarks_push/` | Labels and landmarks of the first 31 tutorial clips (26 people, 81 reps); the files keep the name "push" from the first three exercises |
| `extract_push.ts` → `push_dataset.csv` | Training table |
| `train_push_models.ipynb` | Training and test notebook (written by `make_push_notebook.py`). In Colab, choose `push_dataset.csv`, `pairs_dataset.csv`, `pull_leg_dataset.csv` and `rep_phase_dataset.csv` |
| `evaluate_push.ts` → `evaluation_push.csv` | The whole app engine on every clip, using models that never saw that person |

On 29 December 2026 these five models were trained again with the matched wrong-form and right-form clips added (see the last section), so each now has 8 to 10 people. The bench press model was not: its new clips are mostly re-cuts of videos it already knew, and a trial changed little (accuracy 0.850 to 0.857, exact clips 21 to 22 of 25).

Phase accuracy on unseen people (leave-one-person-out, first and new clips together):

| Exercise | People | Random forest (used) | Logistic regression | Bench model, not retrained |
|---|---|---|---|---|
| Shoulder press | 9 | 0.899 | 0.890 | 0.887 |
| Overhead extension | 10 | 0.952 | 0.875 | 0.841 |
| Lateral raise | 9 | 1.000 | 0.989 | 0.829 |
| Bicep curl | 8 | 0.987 | 0.987 | 0.251 |
| Back squat | 8 | 0.972 | 0.990 | 0.962 |

Rep counting on the first 31 clips, before and after adding the new clips:

| Exercise | Reps found / true, now | Exact clips, before | Exact clips, now |
|---|---|---|---|
| Shoulder press | 11 / 10 | 8 of 8 | 7 of 8 |
| Lateral raise | 15 / 15 | 6 of 6 | 6 of 6 |
| Overhead extension | 23 / 23 | 3 of 5 | 3 of 5 |
| Bicep curl | 12 / 12 | 4 of 4 | 4 of 4 |
| Back squat | 17 / 21 | 7 of 8 | 7 of 8 |

For the squat the same six inputs are measured on hip, knee and ankle instead of shoulder, elbow and wrist. In a curl, straight arms are the "top" and the lowering is timed after the arm bends.
For overhead extension the total matches only because one clip has a rep too many (12 of 11) and another a rep too few (4 of 5). Four of the eight shoulder press clips contain no full rep; there the correct count is 0.

Limits:

- Eight to ten people per exercise. 1.000 means the two phases look very different in these clips, not that the model is perfect. Frames between the phases are not labelled and not scored.
- All clips in this table show correct form. Their limits were set on these same reps, so few false warnings here is expected. For real mistakes, see the wrong / right test below.
- In a press or extension, hands below the shoulders never count as the top. This was added after full videos counted dumbbells resting on the thighs as reps, so it has not been tested on new videos.
- Overhead extension should be filmed from the side. From the front the head hides the hands, and 3 of 7 reps got a false warning.
- Squat: all four missed reps are in clip Q1, where the lifter does quick reps without standing up fully (knee about 140-153°). The app then sees two reps as one, so it asks the user to stand up fully between reps. Taking the bar off the rack can also count as a rep in a recorded video, so the video should start after that.
- Squat: logistic regression scores slightly higher here (0.990) than the forest (0.972). With eight people this difference is too small to choose on.
- Shoulder press: one clip with no full rep (S4a) now counts one.
- Squat: leaning forward is not checked. One clip shows it as a mistake (torso about 54° from upright), but a correct squat in another clip leans 53-56° too, so no limit separates them. Knees falling inwards are not checked either.
- Curl: clips C2 and C4 are filmed at an angle with the far arm partly hidden. They were first labelled as front view, where the app needs both arms and found no reps, and are now scored as side view. The front view is therefore tested on one person only.
- The clips were labelled by one rater with AI help and must be checked by the author.

## Wrong form against right form

83 matched clips (145 reps) show the same exercise done wrong and right, mostly by the same person in the same place. Reps and mistakes were labelled by eye before seeing any app output.

| File | What it is |
|---|---|
| `labels_pairs.json`, `landmarks_pairs/` | Labels, mistake shown, and landmarks (each camera view cropped out of the split screen) |
| `evaluate_pairs.ts`, `heldout_pairs.py` | The test; commands are at the top of `evaluate_pairs.ts` |
| `evaluation_pairs.csv` | Every rep with its measurements, score and warnings |

**First test** = the app before it had seen these clips. This is the independent result. **Now** = after the clips were used for training and for the curl limits. The person tested is always left out of the training, but the curl limits and the curl counting point were chosen while looking at these clips, so the second column is not independent proof.

| Exercise | Phase accuracy, first test | Now | Exact clips, first test | Now |
|---|---|---|---|---|
| Bench press (3 variations) | 0.893-0.972 | same model | 22 of 26 | 22 of 26 |
| Shoulder press | 0.716 | 0.777 | 7 of 13 | 9 of 13 |
| Lateral raise | 1.000 | 1.000 | 7 of 8 | 7 of 8 |
| Overhead extension | 0.931 | 0.931 | 13 of 16 | 13 of 16 |
| Bicep curl | 0.925 | 0.962 | 8 of 10 | 10 of 10 |
| Back squat | 0.992 | 0.988 | 8 of 10 | 8 of 10 |
| All | | | 65 of 83 | 69 of 83 |

| Reps warned | First test | Now |
|---|---|---|
| Elbow flare in a bench press, from the side (wrong) | 5 of 5 | 5 of 5 |
| Elbows moving forward in a curl (wrong) | 0 of 7 | 5 of 6 |
| Arms not straightened in a curl (wrong) | 1 of 4 | 1 of 4 |
| Curl lowered too fast, on right-form reps (false) | 7 of 14 | 0 of 13 |
| Curl elbows forward, on right-form reps (false) | 0 of 14 | 1 of 13 |
| Any warning, wrong form | 34 of 72 | 33 of 69 |
| Any warning, right form | 27 of 70 | 21 of 68 |
| Mean score, wrong / right form | 79 / 83 | 79 / 84 |

The totals differ because one false extra rep is no longer counted in some clips.

What changed for the curl:

- Elbow limit 55 to 39 degrees, beginner tolerance 10 to 5. With the tolerance, a beginner is warned above 44.
- Lowering limit 0.5 to 0.4 s, and a curl rep is now counted when the model is 80% sure the arm is down instead of 60%. At 60% the rep was counted while the arm was still coming down, so the lowering looked too fast. Values of 70%, 80% and 90% all give the same exact counts.

Limits:

- The app still does not reliably tell wrong from right overall. Most mistakes in these clips have no rule: shrugging, body swing, back position, heels, bench angle in a shoulder press, dumbbells touching, and elbow flare in an overhead extension or from the front.
- The new curl elbow limit also warns one correct rep in the first clips (C4). No clip shows a curl that is truly dropped, so how well the lowering limit catches one is not measured.
- **Locked elbows** are treated as a mistake (the author's decision, 29 December 2026; some sources ask for full extension). The app tells users to stop with the arms almost straight. It cannot warn about a locked elbow: MediaPipe reads the locked reps at 149-166 degrees and correct reps at up to 171, so no limit separates them.
- Phase accuracy covers labelled frames only. Two views of one take count as two clips.

## Rows, pulldowns and leg machines

Seven more exercises, trained on 29 December 2026 the same way. The models above did not change. Both pulldowns share one model, because they are the same movement with a different grip.

| File | What it is |
|---|---|
| `labels_pull_leg.json`, `landmarks_pull_leg/` | 103 clips labelled by eye before seeing any tracking or model output; `skip` marks 9 clips that are not used, and why |
| `pull_leg_dataset.csv` | Training table (`npx tsx ml/evaluate_pairs.ts pull_leg features`) |
| `evaluation_pull_leg.csv` | Every rep with its measurements, score and warnings (`npx tsx ml/evaluate_pairs.ts pull_leg`) |

Every person is tested by a model that never saw them:

| Exercise | People | Clips | Phase accuracy | F1 | Exact clips | Reps found / true |
|---|---|---|---|---|---|---|
| Barbell row | 11 | 15 | 0.958 | 0.967 | 13 of 15 | 30 / 34 |
| Rear delt row | 9 | 15 | 0.948 | 0.956 | 10 of 15 | 35 / 38 |
| Lat pulldown | 15 (both) | 20 | 0.983 (both) | 0.985 (both) | 19 of 20 | 28 / 27 |
| Reverse-grip pulldown | | 12 | | | 9 of 12 | 23 / 27 |
| Leg extension | 8 | 12 | 0.938 | 0.931 | 9 of 12 | 34 / 39 |
| Leg press | 7 | 11 | 0.982 | 0.982 | 8 of 11 | 13 / 12 |
| Lying leg curl | 8 | 9 | 0.937 | 0.947 | 8 of 9 | 20 / 19 |
| All | | 94 | | | 76 of 94 | 183 / 196 |

**Nine clips were left out after the first training run**, so this is not a fully independent result. With all 103 clips the barbell row had 0.805 accuracy and the lying leg curl 0.710; the other five were the same as above. Two of the nine show an upright row, which is another exercise. In one the weight plate hides the arm. In six the head and shoulders are outside the picture, and MediaPipe then puts the skeleton in the wrong place. The same check was made on every clip, not only on those that scored badly. It is also why the app now asks for the whole body, head to feet, in a leg exercise.

| Reps warned | Result |
|---|---|
| Any warning, wrong form | 11 of 52 |
| Any warning, right form (false) | 13 of 131 |
| Legs not straightened in a leg extension (wrong) | 2 of 3 |
| Leg extension swung too fast (wrong) | 0 of 9 |
| Rear delt row stopped short (wrong) | 0 of 1 |

Limits:

- **These exercises count reps well but catch few mistakes.** Most mistakes in the clips have no rule: body swing, rounded back, leaning back, shrugging, locked knees, a bar pulled too low, and the seat or knee position on a machine.
- The warning limits and score ranges were set on the same correct reps they are reported on, so the few false warnings are partly expected.
- The app reads more frames per second than this test (10), so its measurements differ by a few degrees. A correct barbell row clip got a false "not pulling far enough" in the app, because one rep read about 132 degrees there and 126 here. The barbell row limit is now 138, and the other pull limits sit about 6 degrees past the worst well-tracked correct rep.
- No clip shows a shallow leg press, a short leg curl or a pull that is clearly too short, so how well the app catches those is not measured.
- Fast lowering: in the leg extension the fast reps (0.57-0.71 s) overlap the correct ones (0.57-1.86 s), so no limit separates them.
- For the leg extension and the lying leg curl, simpler models score the same or slightly higher than the forest. With eight people the difference is too small to choose on.
- Leg press has only 12 full reps. Five clips show only part of a rep, so their true count is 0; the app counts one rep in two of them.
- The barbell row clip BR2c (filmed from behind) gives 3 of 8 reps, the rear delt row clip RD5c 0 of 3 and the leg extension clip LE4c 0 of 3. The app therefore asks for the phone straight beside the user.
- The BR5 clips look computer-generated. The clips were labelled by one rater with AI help and must be checked by the author.
