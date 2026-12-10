import React, { useEffect, useState, useId } from 'react';
import { useFreya } from '../context/FreyaContext';

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit: string;
  onChange: (val: number) => void;
  note?: string;
}

export const ParamSlider: React.FC<SliderRowProps> = ({
  label,
  value,
  min,
  max,
  step,
  unit,
  onChange,
  note,
}) => {
  const id = useId();
  const formatValue = (v: number) => Number.isFinite(v) ? String(Number(v.toPrecision(5))) : '';
  const [draft, setDraft] = useState(() => formatValue(value));
  useEffect(() => setDraft(formatValue(value)), [value]);
  const commit = () => {
    const parsed = draft.trim() === '' ? NaN : Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(formatValue(value));
      return;
    }
    // Enforce both the allowed range and the slider's step grid.
    const stepped = min + Math.round((parsed - min) / step) * step;
    const next = Math.max(min, Math.min(max, Number(stepped.toPrecision(12))));
    setDraft(formatValue(next));
    if (next !== value) onChange(next);
  };
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-xs">
        <label htmlFor={id} className="text-slate-700 font-medium truncate" title={label}>{label}</label>
        <div className="flex items-center gap-1 shrink-0">
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            id={id}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
            className="w-20 px-1.5 py-0.5 text-right font-mono text-xs tabular-nums border border-slate-300 rounded bg-white text-slate-900 focus:outline-none focus:ring-1 focus:ring-sky-500"
          />
          <span className="font-mono text-[11px] text-slate-500 w-9">{unit}</span>
        </div>
      </div>
      <input
        type="range"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={Math.max(min, Math.min(max, value))}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="freya-slider w-full h-1.5 bg-slate-200 rounded appearance-none"
      />
      {note && <p className="text-[11px] text-slate-500 leading-tight">{note}</p>}
    </div>
  );
};

export const ControlDeck: React.FC = () => {
  const { state, updateMission, updateFlight, updateEntryDesign, updateSoil } = useFreya();
  const { configKey, mission: m, flight: f, entryDesign: ed, soil } = state;

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-5">
      <div className="border-b border-slate-100 pb-2.5">
        <h3 className="text-sm font-semibold text-slate-900">Coupled Flight & Hardware Parameters</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          These inputs update the live flight, thermal and penetration models. Estimates are not hardware or requirements verification.
        </p>
      </div>

      {/* Vehicle & Orbit */}
      <div className="space-y-3">
        <div className="text-xs font-mono font-semibold text-sky-700 uppercase tracking-wider">
          01 · Orbit & Propulsion ({configKey === 'A' ? 'Solid Precursor' : 'Bipropellant / Hybrid'})
        </div>
        <ParamSlider
          label="Parking Orbit Altitude"
          value={m.orbitKm}
          min={200}
          max={800}
          step={10}
          unit="km"
          onChange={(v) => updateMission({ orbitKm: v })}
        />
        <ParamSlider
          label="Target Periapsis"
          value={m.periapsisKm}
          min={15}
          max={110}
          step={5}
          unit="km"
          onChange={(v) => updateMission({ periapsisKm: v })}
        />
        <ParamSlider
          label="Vehicle Wet Mass"
          value={m.wetKg}
          min={12}
          max={80}
          step={0.5}
          unit="kg"
          onChange={(v) => updateMission({ wetKg: v, suspendedKg: v })}
        />
        {configKey === 'A' ? (
          <ParamSlider
            label="De-orbit Motor Impulse (A)"
            value={f.AimpulseNs}
            min={1000}
            max={3400}
            step={50}
            unit="N·s"
            onChange={(v) => updateFlight({ AimpulseNs: v })}
          />
        ) : (
          <ParamSlider
            label="Main Burn Duration (B)"
            value={f.BburnSec}
            min={6}
            max={25}
            step={0.4}
            unit="s"
            onChange={(v) => updateFlight({ BburnSec: v })}
          />
        )}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-xs">
            <label className="flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={f.autoSizeNitrogen20Pct}
                onChange={(e) => updateFlight({ autoSizeNitrogen20Pct: e.target.checked })}
                className="accent-sky-600"
              />
              Auto-Size N₂ (Needed + 20% Margin)
            </label>
            <span className="font-mono text-[11px] text-emerald-700">
              {f.autoSizeNitrogen20Pct ? 'Active' : 'Manual'}
            </span>
          </div>
          {!f.autoSizeNitrogen20Pct && (
            <ParamSlider
              label="Manual N₂ Tank Volume"
              value={f.tankLitres}
              min={0.05}
              max={1.0}
              step={0.01}
              unit="L"
              onChange={(v) => updateFlight({ tankLitres: v })}
            />
          )}
        </div>
      </div>

      {/* Aeroshell & TPS */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <div className="text-xs font-mono font-semibold text-sky-700 uppercase tracking-wider">
          02 · 70° Aeroshell & SLA-561V TPS
        </div>
        <ParamSlider
          label="Aeroshell Diameter"
          value={m.diameterM}
          min={0.6}
          max={2.0}
          step={0.05}
          unit="m"
          onChange={(v) => updateMission({ diameterM: v })}
        />
        <ParamSlider
          label="SLA-561V TPS Thickness"
          value={f.tpsThicknessM * 1000}
          min={8}
          max={80}
          step={1}
          unit="mm"
          onChange={(v) => updateFlight({ tpsThicknessM: v / 1000 })}
        />
        <ParamSlider
          label="CG Offset (x_cg / D)"
          value={ed.cgD}
          min={0.1}
          max={0.28}
          step={0.005}
          unit="D"
          onChange={(v) => updateEntryDesign({ cgD: v })}
        />
        <ParamSlider
          label="Heating Uncertainty Factor"
          value={ed.fluxFactor}
          min={1.0}
          max={2.5}
          step={0.1}
          unit="×"
          onChange={(v) => updateEntryDesign({ fluxFactor: v })}
        />
      </div>

      {/* Extraction, Probes & Regolith */}
      <div className="space-y-3 pt-3 border-t border-slate-100">
        <div className="text-xs font-mono font-semibold text-sky-700 uppercase tracking-wider">
          03 · Extraction, Probes & Regolith
        </div>
        <ParamSlider
          label="Probe Count"
          value={m.count}
          min={1}
          max={7}
          step={1}
          unit="ea"
          onChange={(v) => updateMission({ count: Math.round(v) })}
        />
        <ParamSlider
          label="Single Probe Mass"
          value={m.probeKg}
          min={0.8}
          max={3.5}
          step={0.05}
          unit="kg"
          onChange={(v) => updateMission({ probeKg: v })}
        />
        <ParamSlider
          label="Extraction Altitude"
          value={f.extractionAltM / 1000}
          min={5}
          max={16}
          step={0.5}
          unit="km"
          onChange={(v) => updateFlight({ extractionAltM: v * 1000 })}
        />
        <ParamSlider
          label="Carrier DGB Chute Diameter"
          value={m.pcmChuteM}
          min={0.8}
          max={3.5}
          step={0.1}
          unit="m"
          onChange={(v) => updateMission({ pcmChuteM: v })}
        />
        <ParamSlider
          label="Probe Drogue Diameter"
          value={m.probeChuteM}
          min={0.25}
          max={1.0}
          step={0.05}
          unit="m"
          onChange={(v) => updateMission({ probeChuteM: v })}
        />
        <ParamSlider
          label="Mars Surface Wind"
          value={f.windMps}
          min={-25}
          max={25}
          step={1}
          unit="m/s"
          onChange={(v) => updateFlight({ windMps: v })}
        />
        <ParamSlider
          label="Impact Obliquity Angle"
          value={soil.obliquityDeg}
          min={0}
          max={30}
          step={1}
          unit="°"
          onChange={(v) => updateSoil({ obliquityDeg: v })}
        />
      </div>
    </div>
  );
};
