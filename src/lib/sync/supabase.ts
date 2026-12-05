import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { db } from '../db/dexie'

let client: SupabaseClient | null = null

export function isSupabaseConfigured(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  )
}

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null
  if (!client) {
    client = createClient(
      import.meta.env.VITE_SUPABASE_URL as string,
      import.meta.env.VITE_SUPABASE_ANON_KEY as string,
    )
  }
  return client
}

/** Soft sync: push local workshop rows when online + configured. */
export async function syncWorkshop(workshopId: string) {
  const sb = getSupabase()
  if (!sb || !navigator.onLine) return { ok: false, reason: 'offline_or_unconfigured' as const }

  const [
    workshops,
    templates,
    spools,
    jobs,
    settings,
    workplaces,
    customerOrders,
  ] = await Promise.all([
    db.workshops.where('id').equals(workshopId).toArray(),
    db.templates.where('workshopId').equals(workshopId).toArray(),
    db.spools.where('workshopId').equals(workshopId).toArray(),
    db.jobs.where('workshopId').equals(workshopId).toArray(),
    db.costSettings.where('workshopId').equals(workshopId).toArray(),
    db.workplaces.where('workshopId').equals(workshopId).toArray(),
    db.customerOrders.where('workshopId').equals(workshopId).toArray(),
  ])

  const upserts: Array<[string, unknown[]]> = [
    ['workshops', workshops],
    ['product_templates', templates],
    ['filament_spools', spools],
    ['jobs', jobs],
    ['cost_settings', settings],
    ['workplaces', workplaces],
    ['customer_orders', customerOrders],
  ]

  for (const [table, rows] of upserts) {
    if (!rows.length) continue
    const { error } = await sb.from(table).upsert(rows as never[])
    if (error) {
      console.warn(`sync ${table}`, error.message)
    }
  }

  return { ok: true as const }
}

export function subscribeWorkshop(
  workshopId: string,
  onChange: () => void,
): (() => void) | null {
  const sb = getSupabase()
  if (!sb) return null
  const channel = sb
    .channel(`workshop:${workshopId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'jobs', filter: `workshop_id=eq.${workshopId}` },
      () => onChange(),
    )
    .subscribe()
  return () => {
    void sb.removeChannel(channel)
  }
}
