import bench from './phaseModel.json';
import shoulderPress from './phaseModelShoulderPress.json';
import overheadExtension from './phaseModelOverheadExtension.json';
import lateralRaise from './phaseModelLateralRaise.json';
import bicepCurl from './phaseModelBicepCurl.json';
import squat from './phaseModelSquat.json';
import barbellRow from './phaseModelBarbellRow.json';
import rearDeltRow from './phaseModelRearDeltRow.json';
import pulldown from './phaseModelPulldown.json';
import legExtension from './phaseModelLegExtension.json';
import legPress from './phaseModelLegPress.json';
import legCurl from './phaseModelLegCurl.json';

/** One decision tree as flat arrays. `left` is -1 on a leaf; `value` is the leaf's probability of "top". */
interface Tree {
  feature: number[];
  threshold: number[];
  left: number[];
  right: number[];
  value: number[];
}

export interface PhaseModel {
  features: string[];
  trees: Tree[];
}

/** Random forests trained in ml/ (Colab notebooks). The bench model is unchanged by the other exercises. */
export const PHASE_MODELS = { bench, shoulderPress, overheadExtension, lateralRaise, bicepCurl, squat, barbellRow, rearDeltRow, pulldown, legExtension, legPress, legCurl } satisfies Record<string, PhaseModel>;

/** Probability (0-1) that the arms are at the top: straight in a press, extension or curl, lifted in a raise. For the legs: straight. */
export function topProbability(features: number[], model: PhaseModel = bench): number {
  let sum = 0;
  for (const t of model.trees) {
    let n = 0;
    while (t.left[n] !== -1) n = features[t.feature[n]] <= t.threshold[n] ? t.left[n] : t.right[n];
    sum += t.value[n];
  }
  return sum / model.trees.length;
}
