"""Writes train_push_models.ipynb. Run with --run to also execute its code cells here."""
import json, sys, pathlib
here = pathlib.Path(__file__).parent
cells = []
md = lambda s: cells.append({"cell_type": "markdown", "metadata": {}, "source": s.strip()})
code = lambda s: cells.append({"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": s.strip()})
md("""# Formidable: phase models for the exercises other than the bench press
**Goal.** Tell from body landmarks whether the arms are at the **top** (straight, or lifted in a raise) or the **bottom**. For leg exercises the same six inputs are measured on the legs (hip, knee, ankle), and the top is straight legs. The app counts reps from this.

**Method.** Same six inputs and same random forest settings as the bench press model. Nothing was tuned for these exercises.

**Files.** `push_dataset.csv` (first clips, correct form), `pairs_dataset.csv` (matched wrong-form and right-form clips), `pull_leg_dataset.csv` (rows, pulldowns and leg machines) and `rep_phase_dataset.csv` (bench press).""")
code("""import os
missing = [f for f in ('push_dataset.csv', 'pairs_dataset.csv', 'pull_leg_dataset.csv', 'rep_phase_dataset.csv') if not os.path.exists(f)]
if missing:
    from google.colab import files
    print('Choose these files:', missing)
    files.upload()""")
md("## 1. Data\nFrames between the two phases have no label. They are not used for training.")
code("""import json, numpy as np, pandas as pd
push = pd.concat([pd.read_csv(f) for f in ('push_dataset.csv', 'pairs_dataset.csv', 'pull_leg_dataset.csv')], ignore_index=True)
push = push[~push.exercise.isin(['flat_db_press', 'incline_db_press', 'decline_db_press'])]  # the bench press has its own notebook
push['exercise'] = push.exercise.replace({'lat_pulldown': 'pulldown', 'reverse_grip_pulldown': 'pulldown'})  # one movement, two grips: one model
bench = pd.read_csv('rep_phase_dataset.csv').assign(exercise='bench')
FEATURES = list(push.columns[5:])
print(push.groupby('exercise').agg(frames=('label', 'size'), labelled=('label', 'count'), clips=('clip', 'nunique'), people=('group', 'nunique')))""")
md("""## 2. Test on unseen people
**Leave-one-person-out:** each person is tested by a model that never saw them.

Overhead extension also trains on the bench press frames: with only the first five people, the model without them missed almost every rep of the one person filmed lying on an incline bench.""")
code("""from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import accuracy_score, f1_score

FOREST = lambda: RandomForestClassifier(60, max_depth=6, min_samples_leaf=5, class_weight='balanced', random_state=0)
LOGISTIC = lambda: make_pipeline(StandardScaler(), LogisticRegression(class_weight='balanced'))
EXTRA = {'db_shoulder_press': False, 'overhead_extension': True, 'lean_away_lateral_raise': False,
         'db_bicep_curl': False, 'back_squat': False, 'barbell_row': False, 'rear_delt_row': False, 'pulldown': False,
         'leg_extension': False, 'leg_press': False, 'lying_leg_curl': False}
NAMES = {'db_shoulder_press': 'ShoulderPress', 'overhead_extension': 'OverheadExtension', 'lean_away_lateral_raise': 'LateralRaise',
         'db_bicep_curl': 'BicepCurl', 'back_squat': 'Squat', 'barbell_row': 'BarbellRow', 'rear_delt_row': 'RearDeltRow', 'pulldown': 'Pulldown',
         'leg_extension': 'LegExtension', 'leg_press': 'LegPress', 'lying_leg_curl': 'LegCurl'}

def fit(make, d, use_bench):
    t = pd.concat([d, bench]) if use_bench else d
    t = t[t.label.notna()]
    return make().fit(t[FEATURES].values, t.label == 'top')

def held_out(make, d, use_bench):
    p = pd.Series(0.0, d.index)
    for g in d.group.unique():
        test = d.group == g
        p[test] = fit(make, d[~test], use_bench).predict_proba(d.loc[test, FEATURES].values)[:, 1]
    return p

bench_model = fit(FOREST, bench, False)
rows, probs = [], []
for ex, use_bench in EXTRA.items():
    d = push[push.exercise == ex]
    known = d.label.notna()
    results = {'Bench press model, not retrained': pd.Series(bench_model.predict_proba(d[FEATURES].values)[:, 1], d.index),
               'Logistic regression': held_out(LOGISTIC, d, use_bench), 'Random forest (used)': held_out(FOREST, d, use_bench)}
    for name, p in results.items():
        rows.append([ex, name, accuracy_score(d.label[known] == 'top', p[known] > 0.5), f1_score(d.label[known] == 'top', p[known] > 0.5)])
    probs.append(pd.DataFrame({'clip': d['clip'], 'time_ms': d.time_ms, 'p': results['Random forest (used)'].round(4)}))
print(pd.DataFrame(rows, columns=['Exercise', 'Model', 'Accuracy', 'F1']).set_index(['Exercise', 'Model']).round(3))""")
md("## 3. Export for the app\nThe `phaseModel....json` files go to `web/src/ai/`. `heldout_push.csv` is used by `evaluate_push.ts` and `evaluate_pairs.ts`.")
code("""for ex, use_bench in EXTRA.items():
    trees = []
    for e in fit(FOREST, push[push.exercise == ex], use_bench).estimators_:
        t = e.tree_
        trees.append({'feature': t.feature.tolist(), 'threshold': [round(v, 5) for v in t.threshold.tolist()],
                      'left': t.children_left.tolist(), 'right': t.children_right.tolist(),
                      'value': [round(float(v[0][1] / v[0].sum()), 4) for v in t.value]})
    f = f'phaseModel{NAMES[ex]}.json'
    json.dump({'features': FEATURES, 'trees': trees}, open(f, 'w'), separators=(',', ':'))
    print(f, os.path.getsize(f) // 1024, 'KB')
pd.concat(probs).to_csv('heldout_push.csv', index=False)""")
md("""## 4. Limits
- Seven to fifteen people per exercise is still few. Scores near 100% mean the two phases look very different, not that the model is perfect.
- Frames between the phases are not labelled, so they are not part of the accuracy.
- The videos are tutorial clips from the internet, labelled by one rater.""")
src = "\n\n".join(c["source"] for c in cells if c["cell_type"] == "code")
nb = {"nbformat": 4, "nbformat_minor": 5, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}}, "cells": [dict(c, id=f"c{i}") for i, c in enumerate(cells)]}
(here / "train_push_models.ipynb").write_text(json.dumps(nb, indent=1), encoding="utf8")
if "--run" in sys.argv:
    exec(compile(src, "notebook", "exec"), {"__name__": "__main__"})
