'use client';

import { useEffect, useRef, useState } from 'react';
import { Label, cn } from '@/components/ui';

/** Slider that keeps a local draft while dragging and commits once. */
export function SliderField({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit = '%',
  onCommit,
  disabled,
  tone = 'ok',
}: {
  label: string;
  value: number | null;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onCommit: (value: number) => void;
  disabled?: boolean;
  tone?: 'ok' | 'caution' | 'critical';
}) {
  const [draft, setDraft] = useState(value ?? min);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    if (!dragging) setDraft(value ?? min);
  }, [value, dragging, min]);

  const commit = () => {
    if (!dragging) return;
    setDragging(false);
    if (draft !== value) onCommit(draft);
  };

  const toneClass =
    tone === 'critical' ? 'text-critical' : tone === 'caution' ? 'text-caution' : 'text-ok';

  return (
    <div className="space-y-1">
      <div className="flex items-baseline justify-between">
        <Label>{label}</Label>
        <span className="tnum font-mono text-sm font-semibold text-ink">
          {value === null ? 'N/A' : `${Math.round(draft)}${unit}`}
        </span>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={draft}
        disabled={disabled}
        onChange={(event) => {
          setDragging(true);
          setDraft(Number(event.target.value));
        }}
        onPointerUp={commit}
        onPointerCancel={commit}
        onKeyUp={(event) => {
          if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') commit();
        }}
        onBlur={commit}
        className={cn(disabled && 'opacity-40')}
      />
      <div className="flex items-center justify-between">
        <span className={cn('tnum font-mono text-2xs', toneClass)}>
          {draft >= 80 ? 'HIGH WEAR' : draft >= 50 ? 'MANAGE' : 'HEALTHY'}
        </span>
        <div className="flex gap-1">
          {[0, 25, 50, 75, 100].map((preset) => (
            <button
              key={preset}
              type="button"
              disabled={disabled}
              onClick={() => {
                setDragging(false);
                setDraft(preset);
                onCommit(preset);
              }}
              className="tnum rounded border border-line bg-panel-2 px-1.5 py-0.5 font-mono text-2xs text-muted hover:text-ink disabled:opacity-40"
            >
              {preset}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Numeric input with local draft; commits on blur or Enter. */
export function NumberField({
  label,
  value,
  step = 0.1,
  min = 0,
  max = 3600,
  unit,
  placeholder = 'N/A',
  onCommit,
  disabled,
  onStep,
}: {
  label: string;
  value: number | null;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  placeholder?: string;
  onCommit: (value: number) => void;
  disabled?: boolean;
  onStep?: (delta: number) => void;
}) {
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  const [focused, setFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!focused) setDraft(value === null ? '' : String(value));
  }, [value, focused]);

  const commit = () => {
    setFocused(false);
    const parsed = Number(draft);
    if (draft.trim() === '' || !Number.isFinite(parsed)) {
      setDraft(value === null ? '' : String(value));
      return;
    }
    const clamped = Math.max(min, Math.min(max, parsed));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="flex items-stretch overflow-hidden rounded border border-line bg-panel-2">
        {onStep ? (
          <button
            type="button"
            aria-label={`Decrease ${label}`}
            disabled={disabled}
            onClick={() => onStep(-step)}
            className="w-8 shrink-0 border-r border-line text-muted hover:text-ink disabled:opacity-40"
          >
            −
          </button>
        ) : null}
        <input
          ref={inputRef}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={draft}
          aria-label={label}
          placeholder={placeholder}
          disabled={disabled}
          onFocus={() => setFocused(true)}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault();
              inputRef.current?.blur();
            }
          }}
          className="tnum h-9 w-full min-w-0 bg-transparent px-2 text-center font-mono text-sm text-ink placeholder:text-dim focus:outline-none disabled:opacity-40"
        />
        {unit && draft !== '' ? (
          <span className="flex items-center pr-2 font-mono text-2xs text-dim">{unit}</span>
        ) : null}
        {onStep ? (
          <button
            type="button"
            aria-label={`Increase ${label}`}
            disabled={disabled}
            onClick={() => onStep(step)}
            className="w-8 shrink-0 border-l border-line text-muted hover:text-ink disabled:opacity-40"
          >
            +
          </button>
        ) : null}
      </div>
    </div>
  );
}
