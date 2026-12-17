import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { ApiError } from '@/shared/api/apiError'
import { httpAuthAdapter } from '@/shared/api/httpAuthAdapter'
import {
  getAccessToken,
  refreshSession,
  setAccessToken,
  takeRefreshFailure,
} from '@/shared/api/sessionManager'
import type { AuthUser, ChangePasswordInput, LoginCredentials } from '@/shared/schemas/auth.schema'
import type { LocalSession } from '@/shared/storage/db'
import { recordSessionEnd } from '@/shared/lib/sessionEnd'
import { clearAllLocalData } from '@/shared/storage/localData'
import { useRoleStore } from '@/shared/stores/roleStore'
import { useUserStore } from '@/shared/stores/userStore'
import { clearLocalSession, getLocalSession, saveLocalSession } from '@/shared/storage/session'
export type AuthStatus = 'unknown' | 'authenticated' | 'anonymous'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<AuthUser | null>(null)
  // 'unknown' until bootstrap() finishes, so the route guard can wait instead of flashing /login.
  const status = ref<AuthStatus>('unknown')

  const isAuthenticated = computed(() => status.value === 'authenticated')

  // A signed-in user with an organization and no password change due: the only kind that may
  // use organization data (tanks, reading sync).
  const canUseOrganization = computed(() => {
    const current = user.value
    return (
      status.value === 'authenticated' &&
      current !== null &&
      current.organizationId !== null &&
      !current.mustChangePassword
    )
  })
  const permissions = computed(() => new Set(user.value?.permissions ?? []))

  // Permission keys only, never role names. Hiding a button is UX; the backend enforces.

  function hasPermission(key: string): boolean {
    if (user.value?.isSuperAdmin) return true
    return permissions.value.has(key)
  }

  function setSession(next: AuthUser): void {
    user.value = next
    status.value = 'authenticated'
  }

  async function applyProfileUpdate(next: AuthUser): Promise<void> {
    setSession(next)
    await persistSession(next)
  }

  // Ends the session and clears everything stored on this phone (readings and session), so the
  // next user starts from nothing. Used by logout and by a forced logout (the session ended or
  // the user is inactive): unsent readings are lost, by decision.
  async function clearSession(): Promise<void> {
    // A signed-in user whose refresh was refused is told why on the login page. A voluntary
    // logout, and the quiet start without a session, record nothing.
    const failure = takeRefreshFailure()
    if (status.value === 'authenticated' && failure !== null) recordSessionEnd(failure)
    setAccessToken(null)
    user.value = null
    status.value = 'anonymous'
    await clearAllLocalData()
    useUserStore().reset() // the next user must not see this admin's user list
    useRoleStore().reset()
  }

  // A user who must change the password has no local session until the change is done, so an
  // offline start cannot skip the forced screen.
  async function persistSession(me: AuthUser): Promise<void> {
    if (me.mustChangePassword) await clearLocalSession()
    else await saveLocalSession(me)
  }

  // Reads the signed-in user again, for example after a change to his role's permissions, and keeps
  // the session in step. Returns false when it could not (no token, offline, the server said no):
  // the caller tries again at the next trigger.
  async function reloadUser(): Promise<boolean> {
    const token = getAccessToken()
    if (!token) return false
    try {
      const me = await httpAuthAdapter.fetchMe(token)
      setSession(me)
      await persistSession(me)
      return true
    } catch (error) {
      if (error instanceof ApiError) return false
      throw error
    }
  }

  async function login(credentials: LoginCredentials): Promise<void> {
    const token = await httpAuthAdapter.login(credentials)
    setAccessToken(token)
    const me = await httpAuthAdapter.fetchMe(token)
    setSession(me)
    await persistSession(me)
  }

  // The response carries a new access token and a new refresh cookie. It does not return the
  // user, so the user is fetched again to pick up `mustChangePassword: false`.
  async function changePassword(input: ChangePasswordInput): Promise<void> {
    const token = await httpAuthAdapter.changePassword(input)
    setAccessToken(token)
    const me = await httpAuthAdapter.fetchMe(token)
    setSession(me)
    await persistSession(me)
  }

  // The user as the phone knows it from the last login (the name and role name are not stored).
  function userFromLocal(local: LocalSession): AuthUser {
    return {
      id: local.userId,
      username: local.username,
      name: null,
      organizationId: local.organizationId,
      organizationName: local.organizationName ?? null,
      roleName: null,
      permissions: local.permissions,
      isSuperAdmin: local.isSuperAdmin,
      mustChangePassword: local.mustChangePassword,
    }
  }

  // Asks the server for the user: the refresh cookie gives a new access token. 'ended': the
  // server says the session is over, so everything is cleared (forced logout). 'unreachable':
  // offline, server down or throttled, so nothing changes. Any other error is rethrown.
  // `quiet` is for the start without a local session: the login page is already open, so the
  // answer must not disturb it. A user who is signed in by then (a login typed by hand) is left
  // alone, and a session that is over clears nothing.
  async function restoreFromServer(quiet = false): Promise<'restored' | 'ended' | 'unreachable'> {
    try {
      const token = getAccessToken() ?? (await refreshSession())
      const me = await httpAuthAdapter.fetchMe(token)
      if (quiet && status.value === 'authenticated') return 'restored'
      setSession(me)
      await persistSession(me)
      return 'restored'
    } catch (error) {
      if (!(error instanceof ApiError)) throw error
      if (error.kind === 'session_ended' || error.kind === 'unauthorized') {
        if (!quiet) await clearSession()
        return 'ended'
      }
      if (error.kind === 'network' || error.kind === 'server' || error.kind === 'throttled') {
        return 'unreachable'
      }
      throw error
    }
  }

  // Starts the app after a reload. With a local session the app opens at once from it (as it
  // does offline) and the refresh and the user fetch run in the background, so a sleeping
  // server does not hold the screen (Step 30c); a session that the server ended later is a
  // forced logout, and tankSync sends the user to the login page. Without a local session the
  // login page opens at once too (the server may be asleep and need up to 90 seconds) and the
  // server is asked in the background: a valid cookie, for example of a user who still has to
  // change the password, signs the user in by itself (Step 37).
  async function bootstrap(): Promise<void> {
    const local = await getLocalSession()
    if (local) {
      setSession(userFromLocal(local))
      void restoreFromServer()
      return
    }
    status.value = 'anonymous'
    void restoreFromServer(true)
  }

  // Logout needs the server, like login. If the call fails (offline, server down, throttled) the
  // error is thrown and nothing is cleared. A 401 means the session is already over, so it
  // counts as done.
  async function logout(): Promise<void> {
    try {
      await httpAuthAdapter.logout()
    } catch (error) {
      const sessionAlreadyOver = error instanceof ApiError && error.status === 401
      if (!sessionAlreadyOver) throw error
    }
    await clearSession()
  }

  return {
    user,
    status,
    isAuthenticated,
    canUseOrganization,
    hasPermission,
    login,
    changePassword,
    reloadUser,
    applyProfileUpdate,
    bootstrap,
    logout,
    clearSession,
  }
})
