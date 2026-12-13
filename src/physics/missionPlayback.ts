import { TIMELINE_PHASES } from './flightEngine';
import type { MissionPhaseId } from '../types/freya';

const PREVIOUS_SCIENCE_PLAYBACK_MULTIPLIER = 0.5;
export const POST_PENETRATION_PLAYBACK_FACTOR = 0.2;
export const SCIENCE_PLAYBACK_MULTIPLIER = PREVIOUS_SCIENCE_PLAYBACK_MULTIPLIER * POST_PENETRATION_PLAYBACK_FACTOR;
export const isPostPenetrationPhase = (phaseId: MissionPhaseId) => phaseId === 'science' || phaseId === 'return';
export const SCIENCE_CHAPTER_BASE_SECONDS = 8;
export const LIVE_MISSION_BASE_SECONDS = 48;
export const VIDEO_MISSION_BASE_SECONDS = 16;
const science = TIMELINE_PHASES.find(phase => phase.id === 'science');
if (!science) throw new Error('Science phase is missing from the mission playback timeline');
const {startNorm: start, endNorm: end} = science;

/** Display timing only: telemetry and manual scrub positions keep their original normalized phase windows. */
export function createMissionPlayback(baseSeconds: number) {
  const scienceSeconds = SCIENCE_CHAPTER_BASE_SECONDS / SCIENCE_PLAYBACK_MULTIPLIER;
  const scienceStartSeconds = start * baseSeconds;
  const scienceEndSeconds = scienceStartSeconds + scienceSeconds;
  const totalSeconds = scienceEndSeconds + (1 - end) * baseSeconds / POST_PENETRATION_PLAYBACK_FACTOR;

  const playbackPosition = (t: number) => t <= start ? t * baseSeconds
    : t <= end ? scienceStartSeconds + (t - start) / (end - start) * scienceSeconds
    : scienceEndSeconds + (t - end) * baseSeconds / POST_PENETRATION_PLAYBACK_FACTOR;
  const timelinePosition = (seconds: number) => seconds <= scienceStartSeconds ? seconds / baseSeconds
    : seconds <= scienceEndSeconds ? start + (seconds - scienceStartSeconds) / scienceSeconds * (end - start)
    : end + (seconds - scienceEndSeconds) * POST_PENETRATION_PLAYBACK_FACTOR / baseSeconds;

  return {
    scienceSeconds,
    totalSeconds,
    playbackPosition,
    timelinePosition,
    // Carry all fractional frame time through phase boundaries and loop wrap.
    advance(t: number, playbackSeconds: number) {
      return playbackSeconds <= 0 ? t : timelinePosition((playbackPosition(t) + playbackSeconds) % totalSeconds);
    },
    atVideoFraction(fraction: number) {
      return fraction <= 0 ? 0 : fraction >= 1 ? 1 : timelinePosition(fraction * totalSeconds);
    },
  };
}
export const LIVE_MISSION_PLAYBACK = createMissionPlayback(LIVE_MISSION_BASE_SECONDS);
export const VIDEO_MISSION_PLAYBACK = createMissionPlayback(VIDEO_MISSION_BASE_SECONDS);

export const missionPhasePlaybackRate = (phaseId: MissionPhaseId, baseRate: number) =>
  baseRate * (phaseId === 'science' ? SCIENCE_PLAYBACK_MULTIPLIER
    : isPostPenetrationPhase(phaseId) ? POST_PENETRATION_PLAYBACK_FACTOR : 1);

export function initialMissionProgress(query: string) {
  const params = new URLSearchParams(query);
  if(params.get('view') !== 'mission-sim') return 0.02;
  const phase=params.get('phase');
  if(phase==='science') return start;
  if(phase==='impact') return TIMELINE_PHASES.find(p=>p.id==='delivery')?.startNorm ?? 0.02;
  return 0.02;
}

export const PROBE_ANIMATION_SPEEDS = [5, 20, 50, 100] as const;
export type ProbeAnimationSpeed = typeof PROBE_ANIMATION_SPEEDS[number];
export function parseProbeAnimationSpeed(value: string | null): ProbeAnimationSpeed {
  return PROBE_ANIMATION_SPEEDS.find(pct => String(pct) === value) ?? 5;
}
export function probeAnimationDurationMs(speedPct: ProbeAnimationSpeed) {
  return SCIENCE_CHAPTER_BASE_SECONDS * 100000 / speedPct;
}

/** One frame plan, including both chapters, independent of the current playhead. */
export const MISSION_VIDEO_FPS = 30;
export const MISSION_VIDEO_FRAME_COUNT = Math.round(VIDEO_MISSION_PLAYBACK.totalSeconds * MISSION_VIDEO_FPS);
export function missionVideoProgress(frameIndex: number) {
  return VIDEO_MISSION_PLAYBACK.atVideoFraction(frameIndex / (MISSION_VIDEO_FRAME_COUNT - 1));
}
