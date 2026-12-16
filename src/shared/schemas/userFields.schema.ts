import { z } from 'zod'

// Only the lengths from openapi.json are checked here. The phone format belongs to the backend
// (it accepts local numbers such as 01712345678 and numbers with spaces or hyphens); a refused
// number comes back as a code that the form shows next to the field.
export const profileNameFieldSchema = z
  .string()
  .trim()
  .max(100, 'validation.userFields.nameTooLong')

export const profilePhoneFieldSchema = z
  .string()
  .trim()
  .max(32, 'validation.userFields.phoneTooLong')

export const profileAddressFieldSchema = z
  .string()
  .trim()
  .max(200, 'validation.userFields.addressTooLong')