import { z } from 'zod'
import { ALLOWED_EMAIL_DOMAIN } from '../lib/constants'

export const registerSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must be 30 characters or fewer')
      .regex(/^[a-zA-Z0-9._-]+$/, 'Only letters, numbers, dots, underscores, and hyphens allowed'),
    email: z
      .string()
      .trim()
      .email('Enter a valid university email address')
      .refine(
        (v) =>
          !ALLOWED_EMAIL_DOMAIN ||
          ALLOWED_EMAIL_DOMAIN === '*' ||
          v.toLowerCase().endsWith(`@${ALLOWED_EMAIL_DOMAIN.toLowerCase()}`),
        { message: `Please use your @${ALLOWED_EMAIL_DOMAIN} email address` }
      ),
    first_name: z.string().trim().min(1, 'First name is required').max(150),
    last_name: z.string().trim().max(150).optional(),
    field_of_interest: z.string().min(1, 'Please select your primary field of interest'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    password2: z.string().min(8, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.password2, {
    message: "Passwords don't match",
    path: ['password2'],
  })

export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Enter your university email or username'),
  password: z.string().min(1, 'Password is required'),
})

export const verifyOtpSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  otp_code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
})

export type RegisterSchema = z.infer<typeof registerSchema>
export type LoginSchema = z.infer<typeof loginSchema>
export type VerifyOtpSchema = z.infer<typeof verifyOtpSchema>
