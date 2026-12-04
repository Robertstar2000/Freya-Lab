import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Download,
  ExternalLink,
  Layers,
  Presentation,
  Printer,
} from 'lucide-react';
import { useFreya } from '../context/FreyaContext';
import {
  buildFreyaPitchDeck,
  type PitchDeckMetadata,
  type PitchSlideAction,
  type PitchSlideSpec,
} from '../data/freyaPitchDeck';

type PitchDisplayMode = 'stage' | 'all';

const SLIDE_SHORT_LABELS: Record<number, string> = {
  1: 'Overview',
  2: 'Target Zone',
  3: 'Option A (NITLS)',
  4: 'Option B / LoC',
  5: 'Entry CAD R12',
  6: 'Probe Rev C',
  7: '9-Phase EDL',
  8: 'System Closure',
  9: '2028–31 Plan',
  10: 'Verification',
  11: 'References',
};

function buildPitchBriefMarkdown(
  meta: PitchDeckMetadata,
  slides: PitchSlideSpec[],
  configKey: 'A' | 'B'
): string {
  const lines: string[] = [
    `# FREYA Mission Pitch — ${meta.artifactFilename}`,
    `- **Revision:** ${meta.revisionLabel}`,
    `- **Active Vehicle:** ${meta.targetVehicleSummary}`,
    `- **Specification Authority:** ${meta.specAuthority}`,
    `- **Deck Structure:** ${meta.slideCountLabel}`,
    `- **Configuration:** Config ${configKey}`,
    `- **Generated UTC:** ${new Date().toISOString()}`,
    '',
    '---',
    '',
  ];

  for (const slide of slides) {
    lines.push(`## ${slide.code}: ${slide.title}`);
    lines.push(`*${slide.sectionTag} · ${slide.sourceAuthority}*`);
    lines.push('');
    lines.push(`**${slide.subtitle}**`);
    lines.push('');
    lines.push(slide.leadStatement);
    lines.push('');
    lines.push('### Key Metrics');
    for (const stat of slide.keyStats) {
      lines.push(
        `- **${stat.label}:** ${stat.value}${stat.sublabel ? ` (${stat.sublabel})` : ''}`
      );
    }
    lines.push('');
    if (slide.comparisonTable) {
      lines.push('### Summary Table');
      lines.push(`| ${slide.comparisonTable.headers.join(' | ')} |`);
      lines.push(`| ${slide.comparisonTable.headers.map(() => '---').join(' | ')} |`);
      for (const row of slide.comparisonTable.rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      lines.push('');
    }
    if (slide.bullets.length > 0) {
      lines.push('### Key Engineering & Science Points');
      for (const b of slide.bullets) {
        lines.push(`- **${b.heading}:** ${b.detail}`);
      }
      lines.push('');
    }
    lines.push(`> **Briefing Note:** ${slide.presenterNotes}`);
    lines.push('');
    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

interface PitchSlideCardProps {
  slide: PitchSlideSpec;
  totalSlides: number;
  meta: PitchDeckMetadata;
  configKey: 'A' | 'B';
  showNotes: boolean;
  onAction: (action: PitchSlideAction) => void;
}

const PitchSlideCard: React.FC<PitchSlideCardProps> = ({
  slide,
  totalSlides,
  meta,
  configKey,
  showNotes,
  onAction,
}) => {
  const isHeroSlide = slide.number === 1;
  const hasImages = Boolean(slide.images && slide.images.length > 0);
  const multiImage = Boolean(slide.images && slide.images.length > 1);

  return (
    <article className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-sm print-break-inside-avoid">
      {/* Slide Header */}
      <div
        className={
          isHeroSlide
            ? 'bg-slate-900 text-white px-6 py-6 border-b border-slate-800'
            : 'bg-slate-50 text-slate-900 px-6 py-5 border-b border-slate-200'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-4xl">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono uppercase tracking-wider">
              <span
                className={
                  isHeroSlide
                    ? 'px-2 py-0.5 rounded bg-sky-500/20 text-sky-200 border border-sky-400/30 font-semibold'
                    : 'px-2 py-0.5 rounded bg-slate-900 text-white font-semibold'
                }
              >
                {slide.code}
              </span>
              <span className={isHeroSlide ? 'text-slate-300' : 'text-slate-600'}>
                {slide.sectionTag}
              </span>
            </div>

            <h2
              className={`font-display text-xl sm:text-2xl font-bold tracking-tight ${
                isHeroSlide ? 'text-white' : 'text-slate-900'
              }`}
            >
              {slide.title}
            </h2>

            <p
              className={`text-sm leading-snug ${
                isHeroSlide ? 'text-slate-300' : 'text-slate-600'
              }`}
            >
              {slide.subtitle}
            </p>
          </div>

          {slide.action && (
            <button
              type="button"
              onClick={() => onAction(slide.action!)}
              className={`no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                isHeroSlide
                  ? 'bg-sky-600 hover:bg-sky-500 text-white'
                  : 'bg-white hover:bg-slate-100 text-slate-800 border border-slate-300'
              }`}
            >
              <span>{slide.action.label}</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Slide Content Body */}
      <div className="p-6 space-y-5">
        {/* Lead Thesis */}
        <p className="text-sm sm:text-[15px] leading-relaxed text-slate-700 bg-slate-50 border border-slate-200 rounded-md px-4 py-3">
          {slide.leadStatement}
        </p>

        {/* Key Telemetry & Headline Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {slide.keyStats.map((stat) => (
            <div
              key={stat.label}
              className="border border-slate-200 rounded-md p-3 bg-white flex flex-col justify-between"
            >
              <span className="text-[11px] font-mono uppercase tracking-wide text-slate-500">
                {stat.label}
              </span>
              <span className="mt-1 font-mono tabular-nums text-base sm:text-lg font-semibold text-slate-900">
                {stat.value}
              </span>
              {stat.sublabel && (
                <span className="mt-0.5 text-xs text-slate-500 leading-snug">{stat.sublabel}</span>
              )}
            </div>
          ))}
        </div>

        {/* Comparison Table + Hardware Figures / Engineering Bullets */}
        <div
          className={
            hasImages
              ? 'grid grid-cols-1 xl:grid-cols-12 gap-5 items-start'
              : 'space-y-5'
          }
        >
          <div className={hasImages ? 'xl:col-span-7 space-y-4' : 'space-y-4'}>
            {slide.comparisonTable && (
              <div className="border border-slate-200 rounded-md overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs sm:text-[13px]">
                  <thead>
                    <tr className="bg-slate-100 border-b border-slate-200 text-slate-700 font-mono text-[11px] uppercase">
                      {slide.comparisonTable.headers.map((header) => (
                        <th key={header} className="px-3 py-2.5 font-semibold whitespace-nowrap">
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {slide.comparisonTable.rows.map((row, rIdx) => (
                      <tr key={rIdx} className="hover:bg-slate-50/70">
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 align-top ${
                              cIdx === 0
                                ? 'font-semibold text-slate-900 whitespace-nowrap'
                                : 'text-slate-700 font-sans tabular-nums'
                            }`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {slide.bullets.length > 0 && (
              <div
                className={
                  !hasImages && slide.bullets.length >= 3
                    ? 'grid grid-cols-1 md:grid-cols-3 gap-3'
                    : 'grid grid-cols-1 gap-3'
                }
              >
                {slide.bullets.map((bullet) => (
                  <div
                    key={bullet.heading}
                    className="border border-slate-200 rounded-md p-3.5 bg-slate-50/50 space-y-1"
                  >
                    <h3 className="text-sm font-semibold text-slate-900">{bullet.heading}</h3>
                    <p className="text-xs sm:text-[13px] leading-relaxed text-slate-600">
                      {bullet.detail}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {hasImages && slide.images && (
            <div
              className={`xl:col-span-5 grid gap-3 ${
                multiImage ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {slide.images.map((img) => (
                <figure
                  key={img.caption}
                  className="border border-slate-200 rounded-md overflow-hidden bg-slate-950 flex flex-col"
                >
                  <div className="p-3 flex items-center justify-center bg-slate-950 min-h-[150px]">
                    <img
                      src={img.src}
                      alt={img.caption}
                      className="max-h-40 w-auto object-contain"
                      loading="lazy"
                    />
                  </div>
                  <figcaption className="px-3 py-2 bg-slate-900 border-t border-slate-800 space-y-0.5">
                    <div className="text-xs font-medium text-slate-100 leading-snug">
                      {img.caption}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 tabular-nums">
                      <span>{img.dims}</span>
                      <span className="text-sky-300">{img.massLabel}</span>
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>

        {/* Briefing / Speaker Notes */}
        {showNotes && (
          <div className="border border-amber-200 bg-amber-50/60 rounded-md px-4 py-3 text-xs sm:text-[13px] text-slate-700 leading-relaxed">
            <span className="font-mono font-semibold uppercase tracking-wide text-amber-900 mr-2">
              Briefing Note:
            </span>
            {slide.presenterNotes}
          </div>
        )}
      </div>

      {/* Slide Attribution Footer */}
      <footer className="px-6 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
        <span>
          {meta.artifactFilename} · Config {configKey} · {slide.code} / {String(totalSlides).padStart(2, '0')}
        </span>
        <span>Authority: {slide.sourceAuthority}</span>
      </footer>
    </article>
  );
};

export const FreyaPitchView: React.FC = () => {
  const {
    state,
    sim,
    syncedRequirements,
    setActiveView,
    setScienceSubTab,
    setFlightSubTab,
    switchConfig,
  } = useFreya();

  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(0);
  const [displayMode, setDisplayMode] = useState<PitchDisplayMode>('stage');
  const [showNotes, setShowNotes] = useState<boolean>(true);
  const briefBlobUrlRef = useRef<string | null>(null);

  const { meta, slides } = useMemo(
    () => buildFreyaPitchDeck(state, sim, syncedRequirements),
    [state, sim, syncedRequirements]
  );

  const clampedIndex = Math.min(Math.max(0, activeSlideIndex), slides.length - 1);
  const activeSlide = slides[clampedIndex];

  useEffect(() => {
    return () => {
      if (briefBlobUrlRef.current) {
        URL.revokeObjectURL(briefBlobUrlRef.current);
        briefBlobUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (displayMode !== 'stage') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'ArrowRight') {
        setActiveSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
      } else if (e.key === 'ArrowLeft') {
        setActiveSlideIndex((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [displayMode, slides.length]);

  const handleSlideAction = useCallback(
    (action: PitchSlideAction) => {
      if (action.scienceSubTab) {
        setScienceSubTab(action.scienceSubTab);
      }
      if (action.flightSubTab) {
        setFlightSubTab(action.flightSubTab);
      }
      setActiveView(action.view);
    },
    [setActiveView, setFlightSubTab, setScienceSubTab]
  );

  const handleDownloadBrief = useCallback(() => {
    const md = buildPitchBriefMarkdown(meta, slides, state.configKey);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    if (briefBlobUrlRef.current) {
      URL.revokeObjectURL(briefBlobUrlRef.current);
    }
    const url = URL.createObjectURL(blob);
    briefBlobUrlRef.current = url;
    const a = document.createElement('a');
    a.href = url;
    a.download = `FREYA-Pitch-V12-Config-${state.configKey}-Brief.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }, [meta, slides, state.configKey]);

  const handlePrintDeck = useCallback(() => {
    if (displayMode !== 'all') {
      setDisplayMode('all');
      window.setTimeout(() => window.print(), 120);
      return;
    }
    window.print();
  }, [displayMode]);

  return (
    <div className="space-y-5">
      {/* Pitch Provenance & Controls Toolbar */}
      <section className="bg-white border border-slate-200 rounded-lg p-4 sm:p-5 space-y-4 no-print">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-600">
              <span className="font-semibold text-slate-900">{meta.artifactFilename}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.revisionLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{meta.slideCountLabel}</span>
            </div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              FREYA Mission Pitch (V12)
            </h1>
            <p className="text-xs sm:text-sm text-slate-600">
              {meta.targetVehicleSummary} · Authority: {meta.specAuthority}. Metrics, masses, EDL margins, Lab-on-Chip budgets, and SRS counts stay coupled to the active lab simulation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => switchConfig('A')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  state.configKey === 'A'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Config A (20 kg)
              </button>
              <button
                type="button"
                onClick={() => switchConfig('B')}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  state.configKey === 'B'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Config B (50 kg)
              </button>
            </div>

            <div className="inline-flex rounded-md border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setDisplayMode('stage')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  displayMode === 'stage'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Presentation className="w-3.5 h-3.5" />
                Deck Stage
              </button>
              <button
                type="button"
                onClick={() => setDisplayMode('all')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  displayMode === 'all'
                    ? 'bg-white text-slate-900 shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                All 11 Slides
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                showNotes
                  ? 'bg-amber-50 border-amber-300 text-amber-950'
                  : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              {showNotes ? 'Notes On' : 'Notes Off'}
            </button>

            <button
              type="button"
              onClick={handleDownloadBrief}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export Brief (.md)
            </button>

            <button
              type="button"
              onClick={handlePrintDeck}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-slate-900 hover:bg-slate-800 text-white transition-colors whitespace-nowrap shrink-0"
            >
              <Printer className="w-3.5 h-3.5" />
              Print / PDF
            </button>
          </div>
        </div>

        {/* Slide Index Strip (Stage Mode) */}
        {displayMode === 'stage' && (
          <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {slides.map((s, idx) => {
                const selected = idx === clampedIndex;
                return (
                  <button
                    key={s.code}
                    type="button"
                    onClick={() => setActiveSlideIndex(idx)}
                    className={`px-2.5 py-1.5 text-xs rounded-md border transition-colors whitespace-nowrap shrink-0 font-mono ${
                      selected
                        ? 'bg-sky-700 border-sky-700 text-white font-semibold'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {String(s.number).padStart(2, '0')} {SLIDE_SHORT_LABELS[s.number] ?? ''}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={clampedIndex === 0}
                onClick={() => setActiveSlideIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                Prev
              </button>
              <span className="text-xs font-mono tabular-nums text-slate-600 px-1">
                {String(clampedIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
              </span>
              <button
                type="button"
                disabled={clampedIndex === slides.length - 1}
                onClick={() => setActiveSlideIndex((i) => Math.min(slides.length - 1, i + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap shrink-0"
              >
                Next
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Active Stage or Complete Deck */}
      {displayMode === 'stage' ? (
        <PitchSlideCard
          slide={activeSlide}
          totalSlides={slides.length}
          meta={meta}
          configKey={state.configKey}
          showNotes={showNotes}
          onAction={handleSlideAction}
        />
      ) : (
        <div className="space-y-6">
          {slides.map((slide) => (
            <PitchSlideCard
              key={slide.code}
              slide={slide}
              totalSlides={slides.length}
              meta={meta}
              configKey={state.configKey}
              showNotes={showNotes}
              onAction={handleSlideAction}
            />
          ))}
        </div>
      )}
    </div>
  );
};
