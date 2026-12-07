import type { EmotionAnalysisResult } from '../types/emogen'

export interface MeasuredAudioProsody {
  prosody: EmotionAnalysisResult['prosody']
  measured: boolean
}

function estimateFramePitchHz(
  samples: Float32Array,
  start: number,
  length: number,
  sampleRate: number
): number | null {
  const minLag = Math.floor(sampleRate / 380)
  const maxLag = Math.min(Math.floor(sampleRate / 75), Math.floor(length / 2))
  if (maxLag <= minLag) return null

  let zeroLag = 0
  for (let i = 0; i < length; i += 1) {
    const s = samples[start + i]
    zeroLag += s * s
  }
  if (zeroLag < 1e-6) return null

  let bestLag = -1
  let bestCorr = 0

  for (let lag = minLag; lag <= maxLag; lag += 1) {
    let cross = 0
    let normA = 0
    let normB = 0
    const limit = length - lag
    for (let i = 0; i < limit; i += 1) {
      const a = samples[start + i]
      const b = samples[start + i + lag]
      cross += a * b
      normA += a * a
      normB += b * b
    }
    const denom = Math.sqrt(normA * normB)
    if (denom > 1e-8) {
      const corr = cross / denom
      if (corr > bestCorr) {
        bestCorr = corr
        bestLag = lag
      }
    }
  }

  if (bestLag <= 0 || bestCorr < 0.45) return null
  return sampleRate / bestLag
}

/**
 * Decodes recorded browser audio via Web Audio API and computes real acoustic
 * measurements (RMS vocal energy, pause intervals, envelope rate, and F0 pitch).
 */
export async function measureAudioProsody(
  blob: Blob,
  durationSec: number
): Promise<MeasuredAudioProsody> {
  const AudioCtx =
    typeof window !== 'undefined'
      ? window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined

  if (!AudioCtx) {
    return {
      measured: false,
      prosody: {
        pitch: 'Unavailable',
        speed: 'Unavailable',
        energy: 'Unavailable',
        pausePattern: 'Unavailable',
      },
    }
  }

  const audioCtx = new AudioCtx()
  try {
    const buffer = await blob.arrayBuffer()
    const decoded = await audioCtx.decodeAudioData(buffer)
    const samples = decoded.getChannelData(0)
    const sampleRate = decoded.sampleRate
    const totalSamples = samples.length

    if (totalSamples === 0) {
      return {
        measured: false,
        prosody: {
          pitch: 'No signal detected',
          speed: '0 bursts/min',
          energy: 'Silent',
          pausePattern: 'No audio data',
        },
      }
    }

    let totalSq = 0
    for (let i = 0; i < totalSamples; i += 1) {
      totalSq += samples[i] * samples[i]
    }
    const overallRms = Math.sqrt(totalSq / totalSamples)
    const dbfs = overallRms > 1e-6 ? 20 * Math.log10(overallRms) : -96

    const frameSize = Math.max(512, Math.floor(sampleRate * 0.03))
    const frameCount = Math.floor(totalSamples / frameSize)
    const frameRmsList: number[] = []
    let peakFrameRms = 0

    for (let f = 0; f < frameCount; f += 1) {
      const offset = f * frameSize
      let sumSq = 0
      for (let i = 0; i < frameSize; i += 1) {
        const v = samples[offset + i]
        sumSq += v * v
      }
      const rms = Math.sqrt(sumSq / frameSize)
      frameRmsList.push(rms)
      if (rms > peakFrameRms) peakFrameRms = rms
    }

    const activeThreshold = Math.max(0.012, peakFrameRms * 0.18)
    const pitches: number[] = []
    let activeFrames = 0
    let silentRun = 0
    let pauseCount = 0
    let totalPauseFrames = 0
    let speechBursts = 0
    let inBurst = false
    let framesSinceBurst = 99

    for (let f = 0; f < frameRmsList.length; f += 1) {
      const active = frameRmsList[f] >= activeThreshold
      if (active) {
        activeFrames += 1
        if (silentRun >= 5) {
          pauseCount += 1
          totalPauseFrames += silentRun
        }
        silentRun = 0

        if (!inBurst && framesSinceBurst >= 3) {
          speechBursts += 1
          framesSinceBurst = 0
        }
        inBurst = true

        const f0 = estimateFramePitchHz(samples, f * frameSize, frameSize, sampleRate)
        if (f0 !== null) pitches.push(f0)
      } else {
        if (silentRun >= 2) {
          inBurst = false
        }
        silentRun += 1
        framesSinceBurst += 1
      }
    }

    const energyLabel =
      activeFrames === 0 || dbfs < -52
        ? `Silent (${dbfs.toFixed(1)} dBFS)`
        : dbfs < -30
        ? `Low (${dbfs.toFixed(1)} dBFS)`
        : dbfs < -18
        ? `Moderate (${dbfs.toFixed(1)} dBFS)`
        : `High (${dbfs.toFixed(1)} dBFS)`

    let pitchLabel = 'No voiced signal'
    if (pitches.length > 0) {
      pitches.sort((a, b) => a - b)
      const medianPitch = pitches[Math.floor(pitches.length / 2)]
      pitchLabel = `${Math.round(medianPitch)} Hz median`
    }

    const clipMinutes = Math.max(decoded.duration, durationSec, 0.2) / 60
    const speedLabel =
      activeFrames === 0
        ? '0 bursts/min'
        : `${Math.round(speechBursts / clipMinutes)} bursts/min`

    const frameMs = (frameSize / sampleRate) * 1000
    const pauseLabel =
      activeFrames === 0
        ? `Continuous silence (${decoded.duration.toFixed(1)}s)`
        : pauseCount === 0
        ? 'No gaps >= 150 ms'
        : `${Math.round((totalPauseFrames / pauseCount) * frameMs)} ms avg (${pauseCount} ${
            pauseCount === 1 ? 'pause' : 'pauses'
          })`

    return {
      measured: true,
      prosody: {
        pitch: pitchLabel,
        speed: speedLabel,
        energy: energyLabel,
        pausePattern: pauseLabel,
      },
    }
  } catch {
    return {
      measured: false,
      prosody: {
        pitch: 'Audio decode failed',
        speed: 'Unavailable',
        energy: 'Unavailable',
        pausePattern: 'Unavailable',
      },
    }
  } finally {
    await audioCtx.close().catch(() => undefined)
  }
}
