import { z } from 'zod'

import {
  profileAddressFieldSchema,
  profileNameFieldSchema,
  profilePhoneFieldSchema,
} from '@/shared/schemas/userFields.schema'

// Username, email and password rules belong to the backend; name and contact fields follow the
// documented length and phone-format constraints.
export const createUserFormSchema = z.object({
  username: z.string().trim().toLowerCase().min(1, 'validation.required'),
  email: z.string().trim(),
  name: profileNameFieldSchema,
  phone: profilePhoneFieldSchema,
  address: profileAddressFieldSchema,
  roleId: z.string().min(1, 'validation.required'),
  temporaryPassword: z.string().min(1, 'validation.required'),
})

export type CreateUserFormValues = z.infer<typeof createUserFormSchema>