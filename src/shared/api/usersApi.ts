import { authedRequest } from '@/shared/api/authedRequest'
import { meSchema, type UpdateOwnProfileInput } from '@/shared/schemas/auth.schema'
import {
  managedUserSchema,
  messageSchema,
  userListSchema,
  type CreateUserInput,
  type UpdateUserInput,
} from '@/shared/schemas/user.schema'

// The organization is taken from the token: the admin never sends `organizationId`.
export function fetchUsers(options: { page: number; pageSize: number }) {
  const query = new URLSearchParams({
    page: String(options.page),
    pageSize: String(options.pageSize),
  })
  return authedRequest({ path: `/users?${query.toString()}`, schema: userListSchema })
}

export function createUser(input: CreateUserInput) {
  return authedRequest({ method: 'POST', path: '/users', body: input, schema: managedUserSchema })
}

export function fetchOwnProfile() {
  return authedRequest({ path: '/users/me', schema: meSchema })
}

export function updateOwnProfile(input: UpdateOwnProfileInput) {
  return authedRequest({
    method: 'PATCH',
    path: '/users/me',
    body: input,
    schema: meSchema,
  })
}

export function updateUser(id: string, input: UpdateUserInput) {
  return authedRequest({
    method: 'PATCH',
    path: `/users/${id}`,
    body: input,
    schema: managedUserSchema,
  })
}

// Sets a temporary password for the user; the admin hands it over.
export function resetUserPassword(id: string, temporaryPassword: string) {
  return authedRequest({
    method: 'POST',
    path: `/users/${id}/reset-password`,
    body: { temporaryPassword },
    schema: messageSchema,
  })
}