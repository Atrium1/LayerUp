import { Capacitor } from '@capacitor/core'
import { createMockBambuClient } from './mockClient'
import { createMqttBambuClient } from './mqttClient'
import type { BambuStatusClient } from './types'

let singleton: BambuStatusClient | null = null

export function getBambuStatusClient(): BambuStatusClient {
  if (singleton) return singleton
  singleton = Capacitor.isNativePlatform()
    ? createMqttBambuClient()
    : createMockBambuClient()
  return singleton
}

export function isBambuLiveNative(): boolean {
  return Capacitor.isNativePlatform()
}
