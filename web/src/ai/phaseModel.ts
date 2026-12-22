import model from './phaseModel.json';

/** One decision tree as flat arrays. `left` is -1 on a leaf; `value` is the leaf's probability of "top". */
interface Tree {
  feature: number[];
  threshold: number[];
  left: number[];
  right: number[];
  value: number[];
}

/** Random forest trained in ml/train_phase_model.ipynb. Returns the probability (0-1) that the arms are at the top. */
export function topProbability(features: number[]): number {
  let sum = 0;
  for (const t of model.trees as Tree[]) {
    let n = 0;
    while (t.left[n] !== -1) n = features[t.feature[n]] <= t.threshold[n] ? t.left[n] : t.right[n];
    sum += t.value[n];
  }
  return sum / model.trees.length;
}
