import type { BambuLiveSnapshot, BambuLiveUiStatus } from './types'

/** Map Bambu MQTT report JSON → UI snapshot fields. */
export function mapBambuReport(
  payload: unknown,
  prev: BambuLiveSnapshot,
): BambuLiveSnapshot {
  if (!payload || typeof payload !== 'object') return prev

  const root = payload as Record<string, unknown>
  const print =
    root.print && typeof root.print === 'object'
      ? (root.print as Record<string, unknown>)
      : root

  const gcodeState = str(print.gcode_state) ?? str(print.mc_print_stage)
  const status = mapGcodeState(gcodeState)
  const mcPercent = num(print.mc_percent)
  const progressPct =
    mcPercent != null
      ? clamp(mcPercent, 0, 100)
      : num(print.progress) != null
        ? clamp(num(print.progress)!, 0, 100)
        : prev.progressPct

  const remain =
    num(print.mc_remaining_time) ??
    num(print.remain_time) ??
    prev.remainingMinutes

  const printName =
    str(print.subtask_name) ??
    str(print.gcode_file) ??
    str(print.task_name) ??
    prev.printName

  return {
    connected: true,
    status: status === 'unknown' && prev.status !== 'offline' ? prev.status : status,
    progressPct,
    remainingMinutes: remain,
    printName: printName ? stripGcodeExt(printName) : null,
    rawGcodeState: gcodeState,
    lastSeenAt: new Date().toISOString(),
    lastError: null,
  }
}

export function mapGcodeState(state: string | null): BambuLiveUiStatus {
  if (!state) return 'unknown'
  const s = state.toUpperCase()
  if (
    s === 'RUNNING' ||
    s === 'PRINTING' ||
    s === 'PREPARE' ||
    s === 'SLICING' ||
    s.includes('PRINT')
  ) {
    return 'printing'
  }
  if (
    s === 'IDLE' ||
    s === 'FINISH' ||
    s === 'FINISHED' ||
    s === 'SUCCESS' ||
    s === 'FAILED' ||
    s === 'CANCEL' ||
    s === 'CANCELED'
  ) {
    return 'idle'
  }
  if (s === 'PAUSE' || s === 'PAUSED') return 'printing'
  return 'unknown'
}

function str(v: unknown): string | null {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function num(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() && !Number.isNaN(Number(v))) return Number(v)
  return null
}

function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n))
}

function stripGcodeExt(name: string) {
  return name.replace(/\.gcode\.3mf$/i, '').replace(/\.3mf$/i, '').replace(/\.gcode$/i, '')
}
