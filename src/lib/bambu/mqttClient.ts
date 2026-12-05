import { Capacitor } from '@capacitor/core'
import { MqttBridge } from '@capgo/capacitor-mqtt'
import { mapBambuReport } from './statusMap'
import {
  EMPTY_SNAPSHOT,
  type BambuLanPrefs,
  type BambuLiveSnapshot,
  type BambuStatusClient,
  type BambuStatusListener,
} from './types'

type Handle = { remove: () => Promise<void> }

export function createMqttBambuClient(): BambuStatusClient {
  let connected = false
  let snap: BambuLiveSnapshot = { ...EMPTY_SNAPSHOT }
  let serial = ''
  const listeners = new Set<BambuStatusListener>()
  const handles: Handle[] = []

  function emit() {
    for (const l of listeners) l(snap)
  }

  function setError(msg: string) {
    snap = {
      ...snap,
      connected: false,
      status: 'offline',
      lastError: msg,
    }
    emit()
  }

  return {
    async connect(prefs: BambuLanPrefs) {
      await this.disconnect()
      serial = prefs.serial.trim()
      const host = prefs.host.trim().replace(/^https?:\/\//, '').split(':')[0]
      const clientId = `layerup-${Date.now().toString(36)}`

      handles.push(
        await MqttBridge.addListener('onConnectComplete', () => {
          connected = true
          snap = {
            ...snap,
            connected: true,
            status: snap.status === 'offline' ? 'unknown' : snap.status,
            lastError: null,
            lastSeenAt: new Date().toISOString(),
          }
          emit()
          void this.requestPushAll?.()
        }),
      )

      handles.push(
        await MqttBridge.addListener('onConnectionLost', (ev) => {
          connected = false
          setError(ev.message || 'connection lost')
        }),
      )

      handles.push(
        await MqttBridge.addListener('onMessageArrived', (ev) => {
          try {
            const data = JSON.parse(ev.message) as unknown
            snap = mapBambuReport(data, snap)
            connected = true
            emit()
          } catch {
            /* ignore non-JSON */
          }
        }),
      )

      try {
        // Bambu LAN MQTT is TLS on 8883 (self-signed). ssl:// is Paho's scheme.
        await MqttBridge.connect({
          serverURI: `ssl://${host}`,
          port: 8883,
          clientId,
          username: 'bblp',
          password: prefs.accessCode.trim(),
          setCleanSession: true,
          connectionTimeout: 20,
          keepAliveInterval: 60,
          setAutomaticReconnect: true,
        })
        await MqttBridge.subscribe({
          topic: `device/${serial}/report`,
          qos: 0,
        })
      } catch (e) {
        connected = false
        setError(e instanceof Error ? e.message : String(e))
        throw e
      }
    },

    async disconnect() {
      for (const h of handles.splice(0)) {
        try {
          await h.remove()
        } catch {
          /* ignore */
        }
      }
      if (Capacitor.isNativePlatform()) {
        try {
          await MqttBridge.disconnect()
        } catch {
          /* ignore */
        }
      }
      connected = false
      snap = {
        ...EMPTY_SNAPSHOT,
        status: 'offline',
        lastSeenAt: snap.lastSeenAt,
        lastError: snap.lastError,
      }
      emit()
    },

    isConnected() {
      return connected
    },

    getSnapshot() {
      return snap
    },

    subscribe(listener) {
      listeners.add(listener)
      listener(snap)
      return () => listeners.delete(listener)
    },

    async requestPushAll() {
      if (!serial || !connected) return
      try {
        await MqttBridge.publish({
          topic: `device/${serial}/request`,
          payload: JSON.stringify({
            pushing: { sequence_id: '0', command: 'pushall' },
          }),
          qos: 0,
          retained: false,
        })
      } catch {
        /* status-only; ignore publish failures */
      }
    },
  }
}
