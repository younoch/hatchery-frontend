import { z } from 'zod'

// Only "filled in" is checked here; the rules belong to the backend, which answers with codes
// that the form shows next to the field.
export const createOrganizationFormSchema = z.object({
  orgName: z.string().trim().min(1, 'validation.required'),
  username: z.string().trim().toLowerCase().min(1, 'validation.required'),
  email: z.string().trim().min(1, 'validation.required'),
  adminName: z.string().trim(),
  temporaryPassword: z.string().min(1, 'validation.required'),
})

export type CreateOrganizationFormValues = z.infer<typeof createOrganizationFormSchema>