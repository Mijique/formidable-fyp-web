"""Writes train_phase_model.ipynb. Run with --run to also execute its code cells here."""
import json, sys, pathlib
here = pathlib.Path(__file__).parent
cells = []
md = lambda s: cells.append({"cell_type": "markdown", "metadata": {}, "source": s.strip()})
code = lambda s: cells.append({"cell_type": "code", "metadata": {}, "execution_count": None, "outputs": [], "source": s.strip()})
md("""# Formidable: rep phase model
**Goal.** Tell from body landmarks whether the arms are at the **top** or the **bottom** of a dumbbell bench press. The app counts a rep from this.

**Input.** MediaPipe finds the body. This notebook trains the next step, on 6 numbers per video frame.

**Files.** `rep_phase_dataset.csv` (features) and `labels.json` (labels made by eye from the video frames).""")
code("""import os
missing = [f for f in ('rep_phase_dataset.csv', 'labels.json') if not os.path.exists(f)]
if missing:
    from google.colab import files
    print('Choose these files:', missing)
    files.upload()""")
md("## 1. Data\nFrames between the two phases have no label. They are not used for training.")
code("""import json, numpy as np, pandas as pd
df = pd.read_csv('rep_phase_dataset.csv')
clips = json.load(open('labels.json'))['clips']
FEATURES = list(df.columns[4:])
labelled = df.label.notna().values
X = df[FEATURES].values
y = (df.label == 'top').astype(int).values
groups = df.group.values
print(len(df), 'frames,', labelled.sum(), 'labelled,', df['clip'].nunique(), 'clips,', df.group.nunique(), 'people or sources')
print(df.label.value_counts())
print(df[labelled].groupby('label')[FEATURES].mean().round(2))""")
md("""## 2. Compare models
**Leave-one-person-out:** each person is tested by a model that never saw them. A random split would put near-identical frames of one person in both sets and give a score that is too high.""")
code("""from sklearn.linear_model import LogisticRegression
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.model_selection import LeaveOneGroupOut
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix

MODELS = {
    'Logistic regression': lambda: make_pipeline(StandardScaler(), LogisticRegression(class_weight='balanced')),
    'Decision tree': lambda: DecisionTreeClassifier(max_depth=3, min_samples_leaf=20, class_weight='balanced', random_state=0),
    # 60 shallow trees: small enough to run on a phone for every camera frame.
    'Random forest': lambda: RandomForestClassifier(60, max_depth=6, min_samples_leaf=5, class_weight='balanced', random_state=0),
}

def held_out(make):
    p = np.zeros(len(y))
    for train, test in LeaveOneGroupOut().split(X, y, groups):
        t = train[labelled[train]]
        p[test] = make().fit(X[t], y[t]).predict_proba(X[test])[:, 1]
    return p

probs = {'Fixed rule: elbow > 160': (df.elbow3d * 180 > 160).astype(float).values}
probs.update({name: held_out(make) for name, make in MODELS.items()})
rows = []
for name, p in probs.items():
    t, a = y[labelled], (p[labelled] > 0.5).astype(int)
    rows.append([name, accuracy_score(t, a), precision_score(t, a), recall_score(t, a), f1_score(t, a)])
results = pd.DataFrame(rows, columns=['Model', 'Accuracy', 'Precision', 'Recall', 'F1']).set_index('Model').round(3)
print(results)
print('Random forest confusion matrix (rows: true bottom, top)')
print(confusion_matrix(y[labelled], (probs['Random forest'][labelled] > 0.5).astype(int)))""")
md("## 3. Which inputs matter, and who is hard")
code("""forest = MODELS['Random forest']().fit(X[labelled], y[labelled])
print(pd.Series(forest.feature_importances_, FEATURES).sort_values(ascending=False).round(3))
ok = pd.Series((probs['Random forest'] > 0.5) == y)[labelled]
print(ok.groupby(groups[labelled]).mean().sort_values().round(2))""")
md("## 4. Export for the app\n`phaseModel.json` goes to `web/src/ai/`. `heldout.csv` is used by `evaluate.ts` to test the whole app engine on unseen people.")
code("""trees = []
for e in forest.estimators_:
    t = e.tree_
    trees.append({'feature': t.feature.tolist(), 'threshold': [round(v, 5) for v in t.threshold.tolist()],
                  'left': t.children_left.tolist(), 'right': t.children_right.tolist(),
                  'value': [round(float(v[0][1] / v[0].sum()), 4) for v in t.value]})
json.dump({'features': FEATURES, 'trees': trees}, open('phaseModel.json', 'w'), separators=(',', ':'))
pd.DataFrame({'clip': df['clip'], 'time_ms': df.time_ms, 'p': probs['Random forest'].round(4)}).to_csv('heldout.csv', index=False)
print(os.path.getsize('phaseModel.json') // 1024, 'KB')""")
md("""## 5. Limits
- The videos are tutorial clips from the internet, not recordings of app users.
- 25 clips are few. Treat the scores as an early result.
- The labels were made by one rater.""")
src = "\n\n".join(c["source"] for c in cells if c["cell_type"] == "code")
nb = {"nbformat": 4, "nbformat_minor": 5, "metadata": {"kernelspec": {"name": "python3", "display_name": "Python 3"}}, "cells": [dict(c, id=f"c{i}") for i, c in enumerate(cells)]}
(here / "train_phase_model.ipynb").write_text(json.dumps(nb, indent=1), encoding="utf8")
if "--run" in sys.argv:
    exec(compile(src, "notebook", "exec"), {"__name__": "__main__"})
