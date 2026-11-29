import React from 'react'
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom'
import { routes } from './paths'
import { Layout } from '@/components/layout/layout'
import { useAuth } from '@/contexts/auth'

const LoginPage = React.lazy(() =>
  import('@/pages/LoginPage').then((mod) => ({ default: mod.default }))
)
const RegisterPage = React.lazy(() =>
  import('@/pages/RegisterPage').then((mod) => ({ default: mod.default }))
)
const JobListPage = React.lazy(() =>
  import('@/pages/JobListPage').then((mod) => ({ default: mod.default }))
)
const JobDetailPage = React.lazy(() =>
  import('@/pages/JobDetailPage').then((mod) => ({ default: mod.default }))
)
const JobCreatePage = React.lazy(() =>
  import('@/pages/JobCreatePage').then((mod) => ({ default: mod.default }))
)
const ApplicationFormPage = React.lazy(() =>
  import('@/pages/ApplicationFormPage').then((mod) => ({ default: mod.default }))
)
const ApplicationStatusPage = React.lazy(() =>
  import('@/pages/ApplicationStatusPage').then((mod) => ({ default: mod.default }))
)
const ApplicationsListPage = React.lazy(() =>
  import('@/pages/ApplicationsListPage').then((mod) => ({ default: mod.default }))
)
const RecruiterDashboardPage = React.lazy(() =>
  import('@/pages/RecruiterDashboardPage').then((mod) => ({ default: mod.default }))
)
const ManageApplicationsPage = React.lazy(() =>
  import('@/pages/ManageApplicationsPage').then((mod) => ({ default: mod.default }))
)
const ProfilePage = React.lazy(() =>
  import('@/pages/ProfilePage').then((mod) => ({ default: mod.default }))
)
const ReviewTasksPage = React.lazy(() =>
  import('@/pages/ReviewTasksPage').then((mod) => ({ default: mod.default }))
)
const SettingsPage = React.lazy(() =>
  import('@/pages/SettingsPage').then((mod) => ({ default: mod.SettingsPage }))
)
const LandingPage = React.lazy(() => import('@/pages/LandingPage'))
const EmployersPage = React.lazy(() => import('@/pages/EmployersPage'))
const ForgotPasswordPage = React.lazy(() => import('@/pages/ForgotPasswordPage'))
const ResetPasswordPage = React.lazy(() => import('@/pages/ResetPasswordPage'))
const VerifyEmailPage = React.lazy(() => import('@/pages/VerifyEmailPage'))
const CandidateOverviewPage = React.lazy(() => import('@/pages/CandidateOverviewPage'))
const SavedJobsPage = React.lazy(() => import('@/pages/SavedJobsPage'))
const AlertsPage = React.lazy(() => import('@/pages/AlertsPage'))
const ApplicantsPage = React.lazy(() => import('@/pages/ApplicantsPage'))
const CompanySetupPage = React.lazy(() => import('@/pages/CompanySetupPage'))
const AboutPage = React.lazy(() => import('@/pages/InfoPages').then((mod) => ({ default: mod.AboutPage })))
const ContactPage = React.lazy(() => import('@/pages/InfoPages').then((mod) => ({ default: mod.ContactPage })))
const FaqPage = React.lazy(() => import('@/pages/InfoPages').then((mod) => ({ default: mod.FaqPage })))
const PrivacyPage = React.lazy(() => import('@/pages/InfoPages').then((mod) => ({ default: mod.PrivacyPage })))
const NotFoundPage = React.lazy(() => import('@/pages/InfoPages').then((mod) => ({ default: mod.NotFoundPage })))

const PublicLayout = ({ children }: { children: React.ReactNode }) => <>{children}</>

const RequireAuth = ({ children }: { children: React.ReactNode }) => {
  const { isAuthenticated, isLoading } = useAuth()
  if (isLoading) return null
  if (!isAuthenticated) return <Navigate to='/login' replace />
  return <>{children}</>
}

const HomeRedirect = () => {
  const { isAuthenticated, isLoading, user } = useAuth()
  if (isLoading) return null
  if (!isAuthenticated) return <LandingPage />
  if (user?.role === 'recruiter' || user?.role === 'admin') {
    return <Navigate to='/dashboard/recruiter' replace />
  }
  if (user?.role === 'reviewer') return <Navigate to='/review-tasks' replace />
  return <Navigate to='/dashboard/candidate' replace />
}

const router = createBrowserRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <HomeRedirect /> },
      { path: routes.overview.slice(1), element: <HomeRedirect /> },
      { path: routes.candidates.slice(1), element: <HomeRedirect /> },
    ],
  },
  {
    path: '/login',
    element: <PublicLayout><LoginPage /></PublicLayout>,
  },
  {
    path: '/register',
    element: <PublicLayout><RegisterPage /></PublicLayout>,
  },
  {
    path: '/forgot-password',
    element: <PublicLayout><ForgotPasswordPage /></PublicLayout>,
  },
  {
    path: '/reset-password',
    element: <PublicLayout><ResetPasswordPage /></PublicLayout>,
  },
  {
    path: '/verify-email',
    element: <PublicLayout><VerifyEmailPage /></PublicLayout>,
  },
  {
    path: '/',
    element: <Layout />,
    children: [
      {
        path: '/employers',
        element: (
          <RequireAuth>
            <EmployersPage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs',
        element: (
          <RequireAuth>
            <JobListPage />
          </RequireAuth>
        ),
      },
      {
        path: '/applications',
        element: (
          <RequireAuth>
            <ApplicationsListPage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs/create',
        element: (
          <RequireAuth>
            <JobCreatePage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs/:id/edit',
        element: (
          <RequireAuth>
            <JobCreatePage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs/:id',
        element: (
          <RequireAuth>
            <JobDetailPage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs/:id/apply',
        element: (
          <RequireAuth>
            <ApplicationFormPage />
          </RequireAuth>
        ),
      },
      {
        path: '/jobs/:id/manage',
        element: (
          <RequireAuth>
            <ManageApplicationsPage />
          </RequireAuth>
        ),
      },
      {
        path: '/applications/:id/status',
        element: (
          <RequireAuth>
            <ApplicationStatusPage />
          </RequireAuth>
        ),
      },
      {
        path: '/dashboard/recruiter',
        element: (
          <RequireAuth>
            <RecruiterDashboardPage />
          </RequireAuth>
        ),
      },
      {
        path: '/profile',
        element: (
          <RequireAuth>
            <ProfilePage />
          </RequireAuth>
        ),
      },
      {
        path: '/settings',
        element: (
          <RequireAuth>
            <SettingsPage />
          </RequireAuth>
        ),
      },
      {
        path: '/review-tasks',
        element: (
          <RequireAuth>
            <ReviewTasksPage />
          </RequireAuth>
        ),
      },
      {
        path: '/dashboard/candidate',
        element: <RequireAuth><CandidateOverviewPage /></RequireAuth>,
      },
      {
        path: '/saved-jobs',
        element: <RequireAuth><SavedJobsPage /></RequireAuth>,
      },
      {
        path: '/alerts',
        element: <RequireAuth><AlertsPage /></RequireAuth>,
      },
      {
        path: '/applicants',
        element: <RequireAuth><ApplicantsPage /></RequireAuth>,
      },
      {
        path: '/company/setup',
        element: <RequireAuth><CompanySetupPage /></RequireAuth>,
      },
      { path: '/about', element: <AboutPage /> },
      { path: '/contact', element: <ContactPage /> },
      { path: '/faq', element: <FaqPage /> },
      { path: '/privacy', element: <PrivacyPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])

export function Router() {
  return <RouterProvider router={router} />
}
