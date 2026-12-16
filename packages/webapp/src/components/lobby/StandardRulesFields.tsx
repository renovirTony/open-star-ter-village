import React from 'react';
import type { StandardExperiments } from '@/game/standard/config';
import {
  FEATURE_KEYS, PROTOTYPE_FEATURES, TREE_PRESETS, standardOptionsLabel, standardRoundCount,
  type StandardOptions,
} from '@/game/standard/options';
import Segmented from './Segmented';

const ROTATION_LABELS: Record<StandardOptions['starterRotation'], string> = {
  none: '不輪替', clockwise: '順時針', counterclockwise: '逆時針',
};

const REWARD_LABELS: Record<StandardExperiments['completionRewards'], string> = {
  fixed: '各 +2', difficulty: '依星數 +1～+4',
};

const presetLabel = (preset: StandardOptions['treePreset']) => {
  const { metric, thresholds } = TREE_PRESETS[preset];
  return `${metric === 'cc' ? '結案複雜度 CC' : '結案數'} ${thresholds.join('／')}`;
};

const keysOf = <K extends string>(record: Record<K, unknown>) => Object.keys(record) as K[];

const hintStyle: React.CSSProperties = { marginTop: 4, fontSize: 12, color: 'var(--ink-mute)' };

type StandardRulesFieldsProps = {
  numPlayers: number;
  options: StandardOptions;
  experiments: StandardExperiments;
  onOptionsChange: (options: StandardOptions) => void;
  onExperimentsChange: (experiments: StandardExperiments) => void;
  disabled: boolean;
};

/** Standard Mode settings. They start folded because the defaults are the original rules. */
export default function StandardRulesFields({
  numPlayers, options, experiments, onOptionsChange, onExperimentsChange, disabled,
}: StandardRulesFieldsProps) {
  const presetId = React.useId();
  return (
    <div>
      <p aria-live="polite" data-testid="standard-rules-summary" style={{ ...hintStyle, marginBottom: 8 }}>
        共 {standardRoundCount(numPlayers, options)} 輪（含最終事件） · {standardOptionsLabel(options)}
      </p>
      <details data-testid="standard-rules-advanced">
        <summary style={{ cursor: 'pointer', fontSize: 13, fontWeight: 700 }}>進階設定 · Advanced rules</summary>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginTop: 12 }}>
          <Segmented
            label="先手輪替"
            options={keysOf(ROTATION_LABELS)}
            value={options.starterRotation}
            onChange={(starterRotation) => onOptionsChange({ ...options, starterRotation })}
            formatOption={(value) => ROTATION_LABELS[value]}
            disabled={disabled}
          />
          <Segmented
            label="額外回合"
            options={[0, 1, 2] as const}
            value={options.extraRounds}
            onChange={(extraRounds) => onOptionsChange({ ...options, extraRounds })}
            formatOption={(value) => `+${value} 輪`}
            disabled={disabled}
          />
          <div>
            <label className="en-cap" htmlFor={presetId} style={{ display: 'block', marginBottom: 6 }}>
              星源樹門檻（第 1～5 層）
            </label>
            <select
              id={presetId}
              value={options.treePreset}
              onChange={(event) => onOptionsChange({ ...options, treePreset: event.target.value as StandardOptions['treePreset'] })}
              disabled={disabled}
              style={{ width: '100%', padding: '8px 10px', border: '1.5px solid var(--ink)', borderRadius: 10, background: 'white' }}
            >
              {keysOf(TREE_PRESETS).map((preset) => <option key={preset} value={preset}>{presetLabel(preset)}</option>)}
            </select>
          </div>
          {FEATURE_KEYS.map((key) => {
            const { label, values, hint } = PROTOTYPE_FEATURES[key];
            const valueLabels = values as Record<string, string>;
            return (
              <div key={key}>
                <Segmented
                  label={label}
                  options={Object.keys(valueLabels)}
                  value={options[key]}
                  onChange={(value) => onOptionsChange({ ...options, [key]: value })}
                  formatOption={(value) => valueLabels[value]}
                  disabled={disabled}
                />
                <div style={hintStyle}>{hint}</div>
              </div>
            );
          })}
          <div>
            <Segmented
              label="發起／結案獎勵"
              options={keysOf(REWARD_LABELS)}
              value={experiments.completionRewards}
              onChange={(completionRewards) => onExperimentsChange({ ...experiments, completionRewards })}
              formatOption={(value) => REWARD_LABELS[value]}
              disabled={disabled}
            />
            <div style={hintStyle}>發起人與結案者各得的影響力。年度結算的發起人額外 +2 照常加計。</div>
          </div>
        </div>
      </details>
    </div>
  );
}
