import { normalizePrefs, type Prefs } from "../../src/shared/prefs"

export const prefsKey = "prefs"

interface StorageArea {
  get(key: string): Promise<Record<string, unknown>>
  set(items: Record<string, Prefs>): Promise<void>
  remove(key: string): Promise<void>
}

type StorageListener = (changes: Record<string, unknown>, areaName: string) => void

interface PrefStorage {
  readonly local: StorageArea
  readonly sync?: StorageArea
  readonly onChanged: {
    addListener(listener: StorageListener): void
    removeListener(listener: StorageListener): void
  }
}

async function readArea(area: StorageArea | undefined): Promise<unknown> {
  try {
    return (await area?.get(prefsKey))?.[prefsKey]
  } catch {
    return undefined
  }
}

export async function readPrefs(storage: PrefStorage): Promise<Prefs> {
  // Local only contains a pending fallback. Prefer it to an older sync value after a failed sync write.
  const local = await readArea(storage.local)
  return normalizePrefs(local ?? await readArea(storage.sync))
}

export async function writePrefs(storage: PrefStorage, prefs: Prefs): Promise<"sync" | "local"> {
  const items = { [prefsKey]: normalizePrefs(prefs) }
  if (storage.sync) {
    try {
      await storage.sync.set(items)
      await storage.local.remove(prefsKey)
      return "sync"
    } catch {
      // Sync can be unavailable or over quota. Preserve the edit on this device.
    }
  }

  await storage.local.set(items)
  return "local"
}

export function watchPrefs(storage: PrefStorage, onPrefs: (prefs: Prefs) => void): () => void {
  let revision = 0
  const refresh = async () => {
    const current = ++revision
    const prefs = await readPrefs(storage)
    if (current === revision) onPrefs(prefs)
  }
  const change: StorageListener = (changes, area) => {
    if ((area === "sync" || area === "local") && prefsKey in changes) void refresh()
  }

  storage.onChanged.addListener(change)
  void refresh()

  return () => {
    storage.onChanged.removeListener(change)
    revision++
  }
}
