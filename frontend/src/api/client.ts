/**
 * API configuration and Axios instance setup
 */

import axios, { type AxiosInstance } from 'axios'
import { toast } from '@/hooks/use-toast'

// Backend API base URL
const API_BASE_URL =
  import.meta.env.VITE_REACT_APP_API_URL ||
  import.meta.env.VITE_API_URL ||
  import.meta.env.REACT_APP_API_URL ||
  'http://localhost:8000'

// Create axios instance with common configuration
export const apiClient: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach the JWT access token to every request if present in localStorage.
apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

let sessionRedirected = false
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url = String(error?.config?.url || '')
    const authAttempt = /\/auth\/(login|register|refresh|password-reset|verify-email)/.test(url)
    if (status === 401 && !authAttempt && !sessionRedirected) {
      sessionRedirected = true
      localStorage.removeItem('access_token')
      localStorage.removeItem('refresh_token')
      toast({
        variant: 'warning',
        title: 'Session ended',
        description: 'Sign in again to continue.',
      })
      if (!window.location.pathname.startsWith('/login')) {
        window.location.assign('/login')
      }
    }
    return Promise.reject(error)
  },
)

// API endpoints
export const API_ENDPOINTS = {
  health: '/health',
  verifyDocument: '/verify-document',

  // Auth
  authRegister: '/auth/register',
  authLogin: '/auth/login',
  authRefresh: '/auth/refresh',
  authMe: '/auth/me',
  authVerifyEmail: '/auth/verify-email',
  authResendVerification: '/auth/resend-verification',
  authPasswordResetRequest: '/auth/password-reset/request',
  authPasswordResetConfirm: '/auth/password-reset/confirm',
  contact: '/contact/',
  companyMe: '/company/me',

  // Jobs
  jobs: '/jobs/',
  jobGenerateCopy: '/jobs/generate-copy',
  jobDetail: (id: number | string) => `/jobs/${id}`,
  jobPublish: (id: number | string) => `/jobs/${id}/publish`,

  // Applications
  applications: '/applications/',
  applicationDraft: '/applications/draft',
  applicationDetail: (id: number | string) => `/applications/${id}` ,
  applicationSubmit: (id: number | string) => `/applications/${id}/submit`,
  applicationVerify: (id: number | string) => `/applications/${id}/verify`,
  applicationVerification: (id: number | string) => `/applications/${id}/verification`,
  applicationHistory: (id: number | string) => `/applications/${id}/history`,
  applicationEligibility: (id: number | string) => `/applications/${id}/eligibility`,
  applicationDocuments: (id: number | string) => `/applications/${id}/documents`,
  documentServe: (storageName: string) => `/applications/documents/serve/${storageName}`,
  applicationsForJob: (id: number | string) => `/applications/job/${id}`,
  applicationTransition: (id: number | string) => `/applications/${id}/transition`,

  // Eligibility / workflow
  reviewTasks: '/applications/review-tasks',
  reviewDecision: (id: number | string) => `/applications/review-tasks/${id}/decision`,

  // Notifications
  notifications: '/notifications/',
  notificationUnreadCount: '/notifications/unread-count',
  notificationRead: (id: number | string) => `/notifications/${id}/read`,

  // Interviews
  interviews: '/interviews/',
  interviewDetail: (id: number | string) => `/interviews/${id}`,

  // Dashboard
  dashboardMetrics: '/dashboard/metrics',
  recruiterMetrics: '/dashboard/recruiter-metrics',
} as const

export default apiClient
