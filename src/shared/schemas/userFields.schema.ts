import { z } from 'zod'

const PHONE_PATTERN = /^\+?[1-9]\d{6,14}$/

export const profileNameFieldSchema = z
  .string()
  .trim()
  .max(100, 'validation.userFields.nameTooLong')

export const profilePhoneFieldSchema = z
  .string()
  .trim()
  .refine(value => value === '' || PHONE_PATTERN.test(value), 'validation.userFields.phoneInvalid')

export const profileAddressFieldSchema = z
  .string()
  .trim()
  .max(200, 'validation.userFields.addressTooLong')
