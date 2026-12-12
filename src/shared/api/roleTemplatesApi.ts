import { authedRequest } from '@/shared/api/authedRequest'
import {
  roleTemplateListSchema,
  roleTemplateSchema,
  type CreateRoleTemplateInput,
  type UpdateRoleTemplateInput,
} from '@/shared/schemas/roleTemplate.schema'

// Super admin only (Step 34): the backend answers 403 to everyone else. There is no single-role
// read and no delete.
export function fetchRoleTemplates() {
  return authedRequest({ path: '/roles', schema: roleTemplateListSchema })
}

export function createRoleTemplate(input: CreateRoleTemplateInput) {
  return authedRequest({ method: 'POST', path: '/roles', body: input, schema: roleTemplateSchema })
}

export function updateRoleTemplate(id: string, input: UpdateRoleTemplateInput) {
  return authedRequest({
    method: 'PATCH',
    path: `/roles/${id}`,
    body: input,
    schema: roleTemplateSchema,
  })
}