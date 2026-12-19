import { authedRequest } from '@/shared/api/authedRequest'
import {
  batchDetailSchema,
  batchListSchema,
  type BatchStatus,
  type CloseBatchInput,
  type CreateBatchInput,
  type UpdateBatchInput,
} from '@/shared/schemas/batch.schema'

export interface BatchListQuery {
  status?: BatchStatus
  tankId?: string
  from?: string // inclusive, on startedAt
  to?: string // exclusive
  page?: number
  pageSize?: number
}

// The newest `startedAt` first; the organization comes from the token (only a super admin sends
// `organizationId`, and the app never does).
export function fetchBatches(query: BatchListQuery = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined) params.set(key, String(value))
  }
  const suffix = params.size > 0 ? `?${params.toString()}` : ''
  return authedRequest({ path: `/batches${suffix}`, schema: batchListSchema })
}

export function fetchBatch(id: string) {
  return authedRequest({ path: `/batches/${id}`, schema: batchDetailSchema })
}

// Creates the batch and its open assignments in one step; 409 `tank_occupied` when a tank is taken.
export function createBatch(input: CreateBatchInput) {
  return authedRequest({
    method: 'POST',
    path: '/batches',
    body: input,
    schema: batchDetailSchema,
  })
}

export function updateBatch(id: string, input: UpdateBatchInput) {
  return authedRequest({
    method: 'PATCH',
    path: `/batches/${id}`,
    body: input,
    schema: batchDetailSchema,
  })
}

export function closeBatch(id: string, input: CloseBatchInput) {
  return authedRequest({
    method: 'POST',
    path: `/batches/${id}/close`,
    body: input,
    schema: batchDetailSchema,
  })
}

export function reopenBatch(id: string) {
  return authedRequest({ method: 'POST', path: `/batches/${id}/reopen`, schema: batchDetailSchema })
}