import type {
  Compound,
  PitStatus,
  PresetCode,
  StrategyAction,
  TelemetrySource,
} from './types';

export const RADIO_PRESETS: { code: PresetCode; label: string; body: string; urgency: 'info' | 'caution' | 'critical' }[] = [
  { code: 'PUSH', label: 'PUSH', body: 'PUSH NOW. Push now, we need this lap.', urgency: 'info' },
  { code: 'MANAGE_TYRES', label: 'MANAGE TYRES', body: 'Manage the tyres. Bring them back to us.', urgency: 'caution' },
  { code: 'BOX_THIS_LAP', label: 'BOX THIS LAP', body: 'Box this lap, box this lap.', urgency: 'critical' },
  { code: 'STAY_OUT', label: 'STAY OUT', body: 'Stay out, stay out, we are extending the stint.', urgency: 'caution' },
  { code: 'DEFEND', label: 'DEFEND', body: 'Defend position. Car behind is in range.', urgency: 'caution' },
  { code: 'ATTACK', label: 'ATTACK', body: 'Attack the car ahead. You have the pace.', urgency: 'info' },
  { code: 'SAVE_TYRES', label: 'SAVE TYRES', body: 'Save the tyres. Target plus two laps on this set.', urgency: 'caution' },
];

export const STRATEGY_OPTIONS: { action: StrategyAction; label: string }[] = [
  { action: 'PIT_NOW', label: 'PIT NOW' },
  { action: 'STAY_OUT', label: 'STAY OUT' },
  { action: 'EXTEND_STINT', label: 'EXTEND STINT' },
  { action: 'SAVE_TYRES', label: 'SAVE TYRES' },
  { action: 'ATTACK', label: 'ATTACK' },
];

export const COMPOUND_STYLES: Record<
  Compound,
  { label: string; dot: string; text: string; ring: string }
> = {
  SOFT: { label: 'SOFT', dot: 'bg-racing', text: 'text-racing', ring: 'ring-racing/60' },
  MEDIUM: { label: 'MED', dot: 'bg-caution', text: 'text-caution', ring: 'ring-caution/60' },
  HARD: { label: 'HARD', dot: 'bg-ink', text: 'text-ink', ring: 'ring-ink/60' },
  INTERMEDIATE: { label: 'INT', dot: 'bg-ok', text: 'text-ok', ring: 'ring-ok/60' },
  WET: { label: 'WET', dot: 'bg-sky-400', text: 'text-sky-400', ring: 'ring-sky-400/60' },
};

export const PIT_STATUS_LABEL: Record<PitStatus, string> = {
  none: 'NO PIT',
  requested: 'PIT REQUESTED',
  in_pit: 'IN PIT LANE',
  done: 'PIT COMPLETE',
};

export const SOURCE_LABEL: Record<TelemetrySource, string> = {
  MANUAL: 'MANUAL INPUT',
  AUTOMATIC: 'AUTOMATIC FEED',
};

export const SOURCE_HINT: Record<TelemetrySource, string> = {
  MANUAL: 'Values entered by the driver on this device.',
  AUTOMATIC: 'Values from a verified telemetry provider.',
};
