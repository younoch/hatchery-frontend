import { z } from 'zod'

import {
  profileAddressFieldSchema,
  profileNameFieldSchema,
  profilePhoneFieldSchema,
} from '@/shared/schemas/userFields.schema'

// Organization names and temporary passwords are validated by the backend; admin contact fields
// follow the documented limits and phone format.
export const createOrganizationFormSchema = z.object({
  orgName: z.string().trim().min(1, 'validation.required'),
  username: z.string().trim().toLowerCase().min(1, 'validation.required'),
  email: z.string().trim(),
  adminName: profileNameFieldSchema,
  phone: profilePhoneFieldSchema,
  address: profileAddressFieldSchema,
  temporaryPassword: z.string().min(1, 'validation.required'),
})

export type CreateOrganizationFormValues = z.infer<typeof createOrganizationFormSchema>