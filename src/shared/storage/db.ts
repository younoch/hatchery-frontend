import Dexie, { type Table } from 'dexie'

import type { OrganizationRole } from '@/shared/schemas/organizationRole.schema'
import type { ManagedUser } from '@/shared/schemas/user.schema'

export type SyncStatus = 'pending' | 'syncing' | 'failed' | 'synced'

export interface Reading {
  id: string // client UUID, also the idempotency key
  tankId: string // tank UUID from the backend
  ph: number
  temperatureC: number
  salinityPpt: number
  oxygenMgL: number
  note?: string
  recordedAt: string // ISO, phone clock
  syncedAt: string | null // server time, never set by the client
  status: SyncStatus
  createdById: string
  isLate: boolean // server-derived
  needsReview: boolean // server-derived
  attempts?: number // send attempts so far; a reading is editable only while this is 0 (2026-11-13)
  errorCode?: string // `failed` only: the error code the server gave
  errorField?: string // `failed` only: the field that code is about, when the server named one
  updatedAt?: string // the server's change marker of this reading (B→F-39), for `expectedUpdatedAt`
  editableUntil?: string | null // until when the author may correct it, set by the server; null: never
}

// A tank of the user's organization, cached from GET /tanks. `position` keeps the server's order.
export interface Tank {
  id: string // UUID
  name: string
  isActive: boolean
  position: number
}

// Small local flags, such as "the user's readings were restored from the server".
export interface Meta {
  key: string
  value: string
}

// Local session: no secrets (no tokens). It lets the app open offline after a cold start.
export interface LocalSession {
  key: 'current' // single row
  userId: string
  username: string
  permissions: string[] // snapshot from the last successful /users/me
  isSuperAdmin: boolean
  organizationId: string | null
  organizationName: string | null
  mustChangePassword: boolean
  savedAt: string // ISO, phone clock
}

// A role of the user's organization, copied from GET /organization-roles. `position` keeps the
// server's order.
export interface StoredRole extends OrganizationRole {
  position: number
}

// A user of the organization, copied from GET /users (Step 29c). `position` keeps the server's order.
export interface StoredUser extends ManagedUser {
  position: number
}

// One answer of the organization dashboard, kept per filter (`key`) with the time it was fetched
// (Step 29d). `data` is parsed again with its schema when it is read.
export interface DashboardCacheEntry {
  key: string
  fetchedAt: string // ISO, phone clock
  data: unknown
}

class HatcheryDB extends Dexie {
  readings!: Table<Reading, string>
  session!: Table<LocalSession, string>
  tanks!: Table<Tank, string>
  meta!: Table<Meta, string>
  organizationRoles!: Table<StoredRole, string>
  users!: Table<StoredUser, string>
  dashboardCache!: Table<DashboardCacheEntry, string>

  constructor() {
    super('hatchery-db')

    // version 1: initial schema. Never edit or remove this call; add version(2) for changes.
    this.version(1).stores({
      readings: 'id, status, recordedAt, createdById, [createdById+tankId+recordedAt]',
    })
    // version 2: adds the local session table. `readings` is repeated unchanged.
    this.version(2).stores({
      readings: 'id, status, recordedAt, createdById, [createdById+tankId+recordedAt]',
      session: 'key',
    })
    // version 3: adds the tanks cache. The old test readings used fixed tank ids (`A1`…) that the
    // server would never accept, so the upgrade deletes them (owner decision 2026-11-13).
    this.version(3)
      .stores({
        readings: 'id, status, recordedAt, createdById, [createdById+tankId+recordedAt]',
        session: 'key',
        tanks: 'id, position',
      })
      .upgrade(tx => tx.table('readings').clear())
    // version 4: a small key-value table for local flags.
    this.version(4).stores({
      readings: 'id, status, recordedAt, createdById, [createdById+tankId+recordedAt]',
      session: 'key',
      tanks: 'id, position',
      meta: 'key',
    })
    // version 5: local copies of rarely changing data (owner decision 2026-12-11). The three
    // tables come in one upgrade; each one is filled only when its own page is opened.
    this.version(5).stores({
      readings: 'id, status, recordedAt, createdById, [createdById+tankId+recordedAt]',
      session: 'key',
      tanks: 'id, position',
      meta: 'key',
      organizationRoles: 'id, position',
      users: 'id, position',
      dashboardCache: 'key',
    })
  }
}

export const db = new HatcheryDB()
