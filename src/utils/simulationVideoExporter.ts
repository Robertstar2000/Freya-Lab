import { ArrayBufferTarget, Muxer } from 'mp4-muxer';

export type VideoExportBackend = 'webcodecs-mp4' | 'mediarecorder-mp4' | 'mjpeg-avi';

export interface VideoExportResult {
  blob: Blob;
  extension: 'mp4' | 'avi';
  mimeType: string;
  backend: VideoExportBackend;
  frameCount: number;
  durationSec: number;
}

const H264_CODECS = [
  'avc1.420028', // Baseline Profile L4.0 (universally supported by PowerPoint)
  'avc1.4d0028', // Main Profile L4.0
  'avc1.640028', // High Profile L4.0
  'avc1.42E01F', // Constrained Baseline L3.1
];

const MP4_MEDIA_RECORDER_MIMES = [
  'video/mp4;codecs=avc1.42E01E',
  'video/mp4;codecs=avc1.420028',
  'video/mp4;codecs=avc1',
  'video/mp4',
];

async function findSupportedWebCodecsH264(width: number, height: number, fps: number): Promise<string | null> {
  if (typeof window === 'undefined' || !('VideoEncoder' in window) || !('VideoFrame' in window)) {
    return null;
  }
  for (const codec of H264_CODECS) {
    try {
      const support = await VideoEncoder.isConfigSupported({
        codec,
        width,
        height,
        bitrate: 5_000_000,
        framerate: fps,
      });
      if (support.supported) return codec;
    } catch {
      // Try next H.264 profile
    }
  }
  return null;
}

function findSupportedMediaRecorderMp4(): string | null {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return null;
  }
  for (const mime of MP4_MEDIA_RECORDER_MIMES) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Try next MIME type
    }
  }
  return null;
}

/**
 * Pure TypeScript RIFF/AVI Motion-JPEG muxer (MJPG) with full idx1 seek table.
 * Universally importable in Microsoft PowerPoint as a fallback when a browser
 * does not expose an H.264 encoder.
 */
function muxMjpegAvi(frames: Uint8Array[], width: number, height: number, fps: number): Uint8Array {
  const numFrames = frames.length;
  const microSecPerFrame = Math.round(1_000_000 / fps);
  const maxFrameSize = frames.reduce((m, f) => Math.max(m, f.byteLength), 0);

  let moviDataBytes = 4; // 'movi'
  for (const f of frames) {
    const padded = f.byteLength + (f.byteLength & 1);
    moviDataBytes += 8 + padded; // '00dc' + size + data
  }

  const avihSize = 56;
  const strhSize = 56;
  const strfSize = 40;
  const strlPayload = 4 + (8 + strhSize) + (8 + strfSize); // 'strl' + strh + strf
  const hdrlPayload = 4 + (8 + avihSize) + (8 + strlPayload); // 'hdrl' + avih + strl
  const idx1Size = numFrames * 16;

  const riffPayload = 4 + (8 + hdrlPayload) + (8 + moviDataBytes) + (8 + idx1Size);
  const totalBytes = 8 + riffPayload;

  const buf = new ArrayBuffer(totalBytes);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);
  let pos = 0;

  const writeStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes[pos++] = s.charCodeAt(i);
  };
  const writeU32 = (v: number) => {
    view.setUint32(pos, v >>> 0, true);
    pos += 4;
  };
  const writeU16 = (v: number) => {
    view.setUint16(pos, v & 0xffff, true);
    pos += 2;
  };

  // RIFF header
  writeStr('RIFF');
  writeU32(riffPayload);
  writeStr('AVI ');

  // LIST hdrl
  writeStr('LIST');
  writeU32(hdrlPayload);
  writeStr('hdrl');

  // avih (Main AVI Header)
  writeStr('avih');
  writeU32(avihSize);
  writeU32(microSecPerFrame);
  writeU32(maxFrameSize * fps); // dwMaxBytesPerSec
  writeU32(0); // dwPaddingGranularity
  writeU32(0x10); // AVIF_HASINDEX
  writeU32(numFrames);
  writeU32(0); // dwInitialFrames
  writeU32(1); // dwStreams
  writeU32(maxFrameSize); // dwSuggestedBufferSize
  writeU32(width);
  writeU32(height);
  writeU32(0);
  writeU32(0);
  writeU32(0);
  writeU32(0);

  // LIST strl
  writeStr('LIST');
  writeU32(strlPayload);
  writeStr('strl');

  // strh (Stream Header)
  writeStr('strh');
  writeU32(strhSize);
  writeStr('vids');
  writeStr('MJPG');
  writeU32(0); // dwFlags
  writeU16(0); // wPriority
  writeU16(0); // wLanguage
  writeU32(0); // dwInitialFrames
  writeU32(1); // dwScale
  writeU32(fps); // dwRate
  writeU32(0); // dwStart
  writeU32(numFrames); // dwLength
  writeU32(maxFrameSize); // dwSuggestedBufferSize
  writeU32(10000); // dwQuality
  writeU32(0); // dwSampleSize
  writeU16(0);
  writeU16(0);
  writeU16(width);
  writeU16(height);

  // strf (BITMAPINFOHEADER)
  writeStr('strf');
  writeU32(strfSize);
  writeU32(40); // biSize
  writeU32(width);
  writeU32(height);
  writeU16(1); // biPlanes
  writeU16(24); // biBitCount
  writeStr('MJPG'); // biCompression
  writeU32(width * height * 3); // biSizeImage
  writeU32(0);
  writeU32(0);
  writeU32(0);
  writeU32(0);

  // LIST movi
  writeStr('LIST');
  writeU32(moviDataBytes);
  writeStr('movi');

  const offsets: Array<{ offset: number; size: number }> = [];
  let relOffset = 4; // offset relative to start of 'movi'
  for (const f of frames) {
    writeStr('00dc');
    writeU32(f.byteLength);
    bytes.set(f, pos);
    pos += f.byteLength;
    if (f.byteLength & 1) {
      bytes[pos++] = 0;
    }
    offsets.push({ offset: relOffset, size: f.byteLength });
    relOffset += 8 + f.byteLength + (f.byteLength & 1);
  }

  // idx1 chunk
  writeStr('idx1');
  writeU32(idx1Size);
  for (const entry of offsets) {
    writeStr('00dc');
    writeU32(0x10); // AVIIF_KEYFRAME
    writeU32(entry.offset);
    writeU32(entry.size);
  }

  return bytes;
}

function canvasToJpegBytes(canvas: HTMLCanvasElement, quality = 0.9): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to encode canvas frame'));
          return;
        }
        blob
          .arrayBuffer()
          .then((ab) => resolve(new Uint8Array(ab)))
          .catch(reject);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Composites a source simulation canvas onto a 16:9 PowerPoint-ready HD recording canvas
 * with a clean top slide banner showing live phase/stage telemetry.
 */
function drawCompositeSlideFrame(
  destCtx: CanvasRenderingContext2D,
  destW: number,
  destH: number,
  sourceCanvas: HTMLCanvasElement,
  headerTitle: string,
  headerMeta: string
) {
  const headerH = 40;
  destCtx.fillStyle = '#050911';
  destCtx.fillRect(0, 0, destW, destH);

  // Crisp top slide ribbon
  destCtx.fillStyle = '#0b1424';
  destCtx.fillRect(0, 0, destW, headerH);
  destCtx.strokeStyle = '#1e293b';
  destCtx.lineWidth = 1;
  destCtx.beginPath();
  destCtx.moveTo(0, headerH - 0.5);
  destCtx.lineTo(destW, headerH - 0.5);
  destCtx.stroke();

  destCtx.fillStyle = '#f8fafc';
  destCtx.font = '600 14px "Plus Jakarta Sans", system-ui, sans-serif';
  destCtx.textAlign = 'left';
  destCtx.textBaseline = 'middle';
  destCtx.fillText(headerTitle, 16, headerH / 2, destW * 0.58);

  destCtx.fillStyle = '#38bdf8';
  destCtx.font = '500 12px "IBM Plex Mono", ui-monospace, monospace';
  destCtx.textAlign = 'right';
  destCtx.textBaseline = 'middle';
  destCtx.fillText(headerMeta, destW - 16, headerH / 2, destW * 0.39);

  // Fit source canvas below header preserving exact aspect ratio (pixel-exact for 1280x680)
  const availW = destW;
  const availH = destH - headerH;
  const srcW = sourceCanvas.width || 1280;
  const srcH = sourceCanvas.height || 680;
  const srcAspect = srcW / srcH;
  const boxAspect = availW / availH;

  let drawW = availW;
  let drawH = availH;
  if (srcAspect > boxAspect) {
    drawH = availW / srcAspect;
  } else {
    drawW = availH * srcAspect;
  }
  const dx = Math.round((availW - drawW) / 2);
  const dy = headerH + Math.round((availH - drawH) / 2);

  destCtx.imageSmoothingEnabled = true;
  destCtx.imageSmoothingQuality = 'high';
  destCtx.drawImage(sourceCanvas, dx, dy, Math.round(drawW), Math.round(drawH));
}

export class PowerPointVideoRecorder {
  readonly width: number;
  readonly height: number;
  readonly fps: number;
  private backend: VideoExportBackend = 'mjpeg-avi';
  private compositeCanvas: HTMLCanvasElement;
  private compositeCtx: CanvasRenderingContext2D;

  // WebCodecs H.264 MP4 state
  private muxer: Muxer<ArrayBufferTarget> | null = null;
  private target: ArrayBufferTarget | null = null;
  private encoder: VideoEncoder | null = null;
  private encoderError: Error | null = null;

  // MediaRecorder MP4 state
  private mediaRecorder: MediaRecorder | null = null;
  private mediaChunks: Blob[] = [];
  private mediaMime = 'video/mp4';

  // MJPEG AVI fallback state
  private jpegFrames: Uint8Array[] = [];

  private frameCount = 0;
  private aborted = false;

  constructor(width = 1280, height = 720, fps = 30, private options: {requireMp4?:boolean} = {}) {
    // Ensure dimensions are divisible by 2 for H.264 compatibility
    this.width = width - (width % 2);
    this.height = height - (height % 2);
    this.fps = fps;

    this.compositeCanvas = document.createElement('canvas');
    this.compositeCanvas.width = this.width;
    this.compositeCanvas.height = this.height;
    const ctx = this.compositeCanvas.getContext('2d');
    if (!ctx) throw new Error('Unable to initialize video capture canvas context');
    this.compositeCtx = ctx;
  }

  async init(): Promise<VideoExportBackend> {
    const h264Codec = await findSupportedWebCodecsH264(this.width, this.height, this.fps);
    if (h264Codec) {
      this.backend = 'webcodecs-mp4';
      this.target = new ArrayBufferTarget();
      this.muxer = new Muxer({
        target: this.target,
        video: {
          codec: 'avc',
          width: this.width,
          height: this.height,
        },
        fastStart: 'in-memory',
      });
      this.encoder = new VideoEncoder({
        output: (chunk, meta) => {
          this.muxer?.addVideoChunk(chunk, meta);
        },
        error: (err) => {
          this.encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      this.encoder.configure({
        codec: h264Codec,
        width: this.width,
        height: this.height,
        bitrate: 5_000_000,
        framerate: this.fps,
      });
      return this.backend;
    }

    const mp4Mime = findSupportedMediaRecorderMp4();
    if (mp4Mime && typeof this.compositeCanvas.captureStream === 'function') {
      this.backend = 'mediarecorder-mp4';
      this.mediaMime = mp4Mime;
      this.mediaChunks = [];
      const stream = this.compositeCanvas.captureStream(this.fps);
      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: mp4Mime,
        videoBitsPerSecond: 5_000_000,
      });
      this.mediaRecorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) this.mediaChunks.push(ev.data);
      };
      this.mediaRecorder.start(250);
      return this.backend;
    }

    if (this.options.requireMp4) throw new Error('This browser cannot create MP4 video. Open Mission Sim in a browser with H.264 recording support.');
    this.backend = 'mjpeg-avi';
    this.jpegFrames = [];
    return this.backend;
  }

  getBackend(): VideoExportBackend {
    return this.backend;
  }

  async addFrame(sourceCanvas: HTMLCanvasElement, headerTitle: string, headerMeta: string): Promise<void> {
    if (this.aborted) return;
    if (this.encoderError) throw this.encoderError;

    drawCompositeSlideFrame(
      this.compositeCtx,
      this.width,
      this.height,
      sourceCanvas,
      headerTitle,
      headerMeta
    );

    if (this.backend === 'webcodecs-mp4' && this.encoder) {
      while (this.encoder.encodeQueueSize > 8 && !this.aborted) {
        await new Promise((r) => setTimeout(r, 8));
      }
      if (this.aborted) return;
      const frameDurationUs = Math.round(1_000_000 / this.fps);
      const timestampUs = this.frameCount * frameDurationUs;
      const videoFrame = new VideoFrame(this.compositeCanvas, {
        timestamp: timestampUs,
        duration: frameDurationUs,
      });
      try {
        this.encoder.encode(videoFrame, { keyFrame: this.frameCount % (this.fps * 2) === 0 });
      } finally {
        videoFrame.close();
      }
    } else if (this.backend === 'mediarecorder-mp4') {
      // Pace real-time MediaRecorder stream to match target fps
      await new Promise((r) => setTimeout(r, Math.round(1000 / this.fps)));
    } else {
      const jpeg = await canvasToJpegBytes(this.compositeCanvas, 0.9);
      this.jpegFrames.push(jpeg);
    }

    this.frameCount += 1;
  }

  async finish(): Promise<VideoExportResult> {
    if (this.aborted) {
      throw new Error('Video capture cancelled');
    }
    const durationSec = this.frameCount / this.fps;

    if (this.backend === 'webcodecs-mp4' && this.encoder && this.muxer && this.target) {
      await this.encoder.flush();
      if (this.encoderError) throw this.encoderError;
      this.encoder.close();
      this.muxer.finalize();
      const blob = new Blob([this.target.buffer], { type: 'video/mp4' });
      return {
        blob,
        extension: 'mp4',
        mimeType: 'video/mp4',
        backend: this.backend,
        frameCount: this.frameCount,
        durationSec,
      };
    }

    if (this.backend === 'mediarecorder-mp4' && this.mediaRecorder) {
      const recorder = this.mediaRecorder;
      await new Promise<void>((resolve) => {
        if (recorder.state === 'inactive') {
          resolve();
          return;
        }
        recorder.onstop = () => resolve();
        recorder.stop();
      });
      const blob = new Blob(this.mediaChunks, { type: this.mediaMime });
      return {
        blob,
        extension: 'mp4',
        mimeType: this.mediaMime,
        backend: this.backend,
        frameCount: this.frameCount,
        durationSec,
      };
    }

    const aviBytes = muxMjpegAvi(this.jpegFrames, this.width, this.height, this.fps);
    const aviCopy = new Uint8Array(aviBytes.byteLength);
    aviCopy.set(aviBytes);
    const blob = new Blob([aviCopy.buffer], { type: 'video/x-msvideo' });
    return {
      blob,
      extension: 'avi',
      mimeType: 'video/x-msvideo',
      backend: 'mjpeg-avi',
      frameCount: this.frameCount,
      durationSec,
    };
  }

  abort(): void {
    this.aborted = true;
    try {
      if (this.encoder && this.encoder.state !== 'closed') {
        this.encoder.close();
      }
    } catch {
      // Ignore cleanup errors
    }
    try {
      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.stop();
      }
    } catch {
      // Ignore cleanup errors
    }
    this.jpegFrames = [];
    this.mediaChunks = [];
  }
}

export function triggerVideoDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
