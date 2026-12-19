import { z } from 'zod'

// Batches (BatchResponseDto, BatchDetailResponseDto and BatchAssignmentResponseDto in
// openapi.json). The events come with their own schema (Step 40g).
export const BATCH_STAGES = ['nauplius', 'zoea', 'mysis', 'pl', 'other'] as const
export const BATCH_STATUSES = ['active', 'completed', 'discarded'] as const

export const batchStageSchema = z.enum(BATCH_STAGES)
export const batchStatusSchema = z.enum(BATCH_STATUSES)

export type BatchStage = z.infer<typeof batchStageSchema>
export type BatchStatus = z.infer<typeof batchStatusSchema>

const batchBase = {
  id: z.string(),
  code: z.string(),
  source: z.string(),
  startedAt: z.string(),
  initialCount: z.number(),
  initialStage: batchStageSchema,
  status: batchStatusSchema,
  closedAt: z.string().nullable(),
  closeNote: z.string().nullable(),
  createdBy: z.object({
    id: z.string(),
    username: z.string(),
    name: z.string().nullable(),
  }),
  createdAt: z.string(),
  updatedAt: z.string(),
  // The tanks the batch holds now, and the values the server derives from the events.
  openTankIds: z.array(z.string()),
  currentStage: batchStageSchema,
  currentCount: z.number(),
  soldCount: z.number(),
  survivalPercent: z.number(), // may exceed 100: counts are estimates
}

export const batchSchema = z.object(batchBase)

export const batchAssignmentSchema = z.object({
  id: z.string(),
  tankId: z.string(),
  startedAt: z.string(),
  endedAt: z.string().nullable(),
  updatedAt: z.string(),
})

export const batchDetailSchema = z.object({
  ...batchBase,
  assignments: z.array(batchAssignmentSchema),
})

export const batchListSchema = z.object({
  items: z.array(batchSchema),
  meta: z.object({
    page: z.number(),
    pageSize: z.number(),
    total: z.number(),
    hasNextPage: z.boolean(),
  }),
})

export type Batch = z.infer<typeof batchSchema>
export type BatchAssignment = z.infer<typeof batchAssignmentSchema>
export type BatchDetail = z.infer<typeof batchDetailSchema>

export interface CreateBatchInput {
  code?: string
  source: string
  startedAt: string
  initialCount: number
  initialStage: BatchStage
  tankIds: string[]
}

// The server needs `expectedUpdatedAt`; the fields are optional and only the changed ones go.
export interface UpdateBatchInput {
  code?: string
  source?: string
  startedAt?: string
  initialCount?: number
  initialStage?: BatchStage
  expectedUpdatedAt: string
}

export interface CloseBatchInput {
  status: 'completed' | 'discarded'
  closedAt?: string
  closeNote?: string
}