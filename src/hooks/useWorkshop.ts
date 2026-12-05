import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../lib/db/dexie'
import { getCostSettings, getMachine, getProfile } from '../lib/workshop'
import type { CostSettings, LocalProfile, MachineState } from '../types'

export type { CostSettings, MachineState }

export function useProfile() {
  const [profile, setProfile] = useState<LocalProfile | null>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    void getProfile().then((p) => {
      setProfile(p)
      setReady(true)
    })
  }, [])

  return { profile, ready, refresh: () => getProfile().then(setProfile) }
}

export function useCostSettings(workshopId?: string) {
  return useLiveQuery(
    async () => (workshopId ? getCostSettings(workshopId) : undefined),
    [workshopId],
  )
}

export function useMachine(workshopId?: string) {
  return useLiveQuery(
    async () => (workshopId ? getMachine(workshopId) : undefined),
    [workshopId],
  ) as MachineState | undefined
}

export function useWorkshopMeta(workshopId?: string) {
  return useLiveQuery(
    async () => (workshopId ? db.workshops.get(workshopId) : undefined),
    [workshopId],
  )
}

export function useLiveCost(workshopId?: string): CostSettings | undefined {
  return useCostSettings(workshopId)
}
