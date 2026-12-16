import { z } from 'zod'

import { paginationMetaSchema } from '@/shared/schemas/user.schema'

// Organizations as the super admin sees them (OrganizationListItemDto and the answer of
// POST /organizations in openapi.json).
export const organizationListItemSchema = z.object({ id: z.string(), name: z.string() })

export const organizationListSchema = z.object({
  items: z.array(organizationListItemSchema),
  meta: paginationMetaSchema,
})

export const createdOrganizationSchema = z.object({
  id: z.string(),
  name: z.string(),
  admin: z.object({
    id: z.string(),
    username: z.string(),
    email: z.string().nullable(),
    name: z.string().nullable(),
    phone: z.string().nullable(),
    address: z.string().nullable(),
  }),
})

export type OrganizationListItem = z.infer<typeof organizationListItemSchema>

// The rules (lengths, username, password) belong to the backend: the app shows the codes it
// answers with.
export interface CreateOrganizationInput {
  name: string
  admin: {
    username: string
    email?: string
    name?: string
    phone?: string | null
    address?: string | null
    temporaryPassword: string
  }
} 