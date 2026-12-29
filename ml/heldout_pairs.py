"""Phase probabilities for the bench press wrong/right pairs. Same forest as the notebook; a person already in the training clips is left out."""
import pandas as pd
from pathlib import Path
from sklearn.ensemble import RandomForestClassifier
here = Path(__file__).parent
bench, pairs = (pd.read_csv(here / f) for f in ('rep_phase_dataset.csv', 'pairs_dataset.csv'))
F = list(bench.columns[4:])
pairs = pairs[pairs.exercise.isin(['flat_db_press', 'incline_db_press', 'decline_db_press'])]
out = []
for person, d in pairs.groupby('group'):
    t = bench[bench.label.notna() & (bench.group != person)]
    m = RandomForestClassifier(60, max_depth=6, min_samples_leaf=5, class_weight='balanced', random_state=0).fit(t[F].values, t.label == 'top')
    out.append(d.assign(p=m.predict_proba(d[F].values)[:, 1].round(4)))
o = pd.concat(out).sort_index()
o[['clip', 'time_ms', 'p']].to_csv(here / 'heldout_pairs.csv', index=False)
k = o[o.label.notna()]
print(k.assign(ok=(k.p > .5) == (k.label == 'top')).groupby('exercise').ok.agg(['mean', 'size']).round(3))
