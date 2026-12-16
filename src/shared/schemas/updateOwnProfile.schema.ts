import { z } from 'zod'

import {
  profileAddressFieldSchema,
  profileNameFieldSchema,
  profilePhoneFieldSchema,
} from '@/shared/schemas/userFields.schema'

export const updateOwnProfileFormSchema = z.object({
  name: profileNameFieldSchema,
  phone: profilePhoneFieldSchema,
  address: profileAddressFieldSchema,
})

export type UpdateOwnProfileFormValues = z.infer<typeof updateOwnProfileFormSchema>
