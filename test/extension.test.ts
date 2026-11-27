import { expect, test } from "bun:test"
import { isAutomaticHost } from "../extension/src/site"
import { prefsKey, readPrefs, watchPrefs, writePrefs } from "../extension/src/storage"
import { defaultPrefs, type Prefs } from "../src/shared/prefs"

const off = { ...defaultPrefs, markdownElegance: false, ligatures: "off" } as const

type Storage = Parameters<typeof readPrefs>[0]
type Listener = Parameters<Storage["onChanged"]["addListener"]>[0]

function storageFixture() {
  const listeners = new Set<Listener>()
  const items: Record<string, Map<string, unknown>> = { sync: new Map(), local: new Map() }
  const failures = new Set<string>()
  const emit = (name: string, key: string) => listeners.forEach((fn) => fn({ [key]: {} }, name))
  const area = (name: string) => {
    const data = items[name]
    if (!data) throw new Error(`Missing ${name} area`)
    return {
      async get(key: string) {
        if (failures.has(`${name}:get`)) throw new Error("Area unavailable")
        return { [key]: data.get(key) }
      },
      async set(next: Record<string, Prefs>) {
        if (failures.has(`${name}:set`)) throw new Error("Write failed")
        for (const [key, value] of Object.entries(next)) {
          data.set(key, value)
          emit(name, key)
        }
      },
      async remove(key: string) { if (data.delete(key)) emit(name, key) },
    }
  }

  return {
    storage: {
      sync: area("sync"),
      local: area("local"),
      onChanged: {
        addListener: (listener: Listener) => { listeners.add(listener) },
        removeListener: (listener: Listener) => { listeners.delete(listener) },
      },
    } satisfies Storage,
    failures,
    emit,
  }
}

test("auto-attach recognizes only loopback and actual 192.168 IPv4 hosts", () => {
  for (const host of ["localhost", "127.0.0.1", "192.168.1.145", "192.168.0.1"]) expect(isAutomaticHost(host)).toBe(true)
  for (const host of ["192.168.1.145.example.com", "192.168.300.4", "192.168.com", "10.0.0.1", "localhost.example.com"]) {
    expect(isAutomaticHost(host)).toBe(false)
  }
})

test("sync writes are preferred; a failed sync write stays effective locally until sync succeeds", async () => {
  const { storage, failures } = storageFixture()
  expect(await readPrefs(storage)).toEqual(defaultPrefs)
  expect(await writePrefs(storage, defaultPrefs)).toBe("sync")
  expect(await storage.sync.get(prefsKey)).toEqual({ prefs: defaultPrefs })

  failures.add("sync:set")
  expect(await writePrefs(storage, off)).toBe("local")
  expect(await readPrefs(storage)).toEqual(off)
  expect(await storage.sync.get(prefsKey)).toEqual({ prefs: defaultPrefs })

  failures.delete("sync:set")
  expect(await writePrefs(storage, off)).toBe("sync")
  expect((await storage.local.get(prefsKey))[prefsKey]).toBeUndefined()
  expect(await readPrefs(storage)).toEqual(off)
})

test("local-only installations persist the same Prefs object", async () => {
  const { storage } = storageFixture()
  const localOnly = { local: storage.local, onChanged: storage.onChanged }
  expect(await writePrefs(localOnly, off)).toBe("local")
  expect(await readPrefs(localOnly)).toEqual(off)
})

test("watch reacts to preference writes, ignores other keys, and unsubscribes", async () => {
  const { storage, emit } = storageFixture()
  const initial = Promise.withResolvers<Prefs>()
  const changed = Promise.withResolvers<Prefs>()
  const seen: Prefs[] = []
  const stop = watchPrefs(storage, (prefs) => {
    seen.push(prefs)
    if (seen.length === 1) initial.resolve(prefs)
    else changed.resolve(prefs)
  })
  expect(await initial.promise).toEqual(defaultPrefs)

  emit("sync", "unrelated")
  await storage.sync.set({ prefs: off })
  expect(await changed.promise).toEqual(off)
  stop()
  await storage.sync.remove(prefsKey)
  await Promise.resolve()
  expect(seen).toEqual([defaultPrefs, off])
})
