import { z } from 'zod'

// The global roles, which are templates: the real permissions are per organization
// (RoleResponseDto in openapi.json). Super admin only (Step 34).
export const roleTemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  permissions: z.array(z.string()),
})

export const roleTemplateListSchema = z.array(roleTemplateSchema)

export type RoleTemplate = z.infer<typeof roleTemplateSchema>

// Only "filled in" is checked in the form; the rules (a name of at least 2 characters, a unique
// name) belong to the backend, which answers with codes.
export const roleTemplateFormSchema = z.object({
  name: z.string().trim().min(1, 'validation.required'),
})

export interface CreateRoleTemplateInput {
  name: string
  permissions: string[]
}

export interface UpdateRoleTemplateInput {
  name?: string
  permissions?: string[]
}