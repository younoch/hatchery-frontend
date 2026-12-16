import { z } from 'zod'

import {
  profileAddressFieldSchema,
  profileNameFieldSchema,
  profilePhoneFieldSchema,
} from '@/shared/schemas/userFields.schema'

// User field limits and phone format follow OpenAPI; role and status are checked for presence.
export const updateUserFormSchema = z.object({
  name: profileNameFieldSchema,
  phone: profilePhoneFieldSchema,
  address: profileAddressFieldSchema,
  roleId: z.string().min(1, 'validation.required'),
  status: z.enum(['active', 'inactive']),
})

export type UpdateUserFormValues = z.infer<typeof updateUserFormSchema>