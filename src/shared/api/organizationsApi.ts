import { authedRequest } from '@/shared/api/authedRequest'
import {
  createdOrganizationSchema,
  organizationListSchema,
  type CreateOrganizationInput,
} from '@/shared/schemas/organization.schema'

// Super admin only (Step 33): the backend answers 403 to everyone else.
export function fetchOrganizations(options: { page: number; pageSize: number }) {
  const query = new URLSearchParams({
    page: String(options.page),
    pageSize: String(options.pageSize),
  })
  return authedRequest({ path: `/organizations?${query.toString()}`, schema: organizationListSchema })
}

export function createOrganization(input: CreateOrganizationInput) {
  return authedRequest({
    method: 'POST',
    path: '/organizations',
    body: input,
    schema: createdOrganizationSchema,
  })
}