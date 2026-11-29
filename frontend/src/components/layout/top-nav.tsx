import { useEffect, useState } from 'react'
import { useNavigate, Link, useLocation } from 'react-router-dom'
import { useAuth } from '@/contexts/auth'
import apiClient, { API_ENDPOINTS } from '@/api/client'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import { LayoutDashboard, Users, FileText, LogOut, Menu, ChevronDown, User, Settings, Bell, Briefcase, Search } from 'lucide-react'

const candidateNavigation = [
  { name: 'Home', href: '/', icon: LayoutDashboard },
  { name: 'Find job', href: '/jobs', icon: Briefcase },
  { name: 'Employers', href: '/employers', icon: Users },
  { name: 'Dashboard', href: '/dashboard/candidate', icon: FileText },
]

const recruiterNavigation = [
  { name: 'Home', href: '/', icon: LayoutDashboard },
  { name: 'Find job', href: '/jobs', icon: Briefcase },
  { name: 'Employers', href: '/employers', icon: Users },
  { name: 'Dashboard', href: '/dashboard/recruiter', icon: FileText },
]

const reviewerNavigation = [
  { name: 'Review', href: '/review-tasks', icon: FileText },
  { name: 'Find job', href: '/jobs', icon: Briefcase },
]

type NavItem = {
  name: string
  href: string
  icon: any
}

type Notice = {
  id: number
  title: string
  body: string
  read: boolean
  application_id?: number | null
}

function personName(fullName: string | null | undefined, email?: string) {
  const words = (fullName || '')
    .split(/\s+/)
    .filter((part) => part && !/^\d{6,}$/.test(part))
  if (words.length === 0) return email?.split('@')[0] || 'Account'
  if (words.length === 1) return words[0]
  return `${words[0]} ${words[words.length - 1]}`
}

function personInitials(fullName: string | null | undefined, email?: string) {
  const label = personName(fullName, email)
  const words = label.split(/\s+/).filter(Boolean)
  const first = words[0]?.[0] || 'A'
  const second = words.length > 1 ? words[words.length - 1][0] : ''
  return `${first}${second}`.toUpperCase()
}

export function TopNav() {
  const { user, isAuthenticated, logout } = useAuth()
  const [userMenuOpen, setUserMenuOpen] = useState(false)
  const [noticesOpen, setNoticesOpen] = useState(false)
  const [notices, setNotices] = useState<Notice[]>([])
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [jobQuery, setJobQuery] = useState('')
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    if (!isAuthenticated) return
    apiClient
      .get<Notice[]>(API_ENDPOINTS.notifications)
      .then((res) => setNotices(res.data || []))
      .catch(() => setNotices([]))
  }, [isAuthenticated, location.pathname])

  const unread = notices.filter((notice) => !notice.read).length
  const shortName = personName(user?.full_name, user?.email)
  const initials = personInitials(user?.full_name, user?.email)
  const accountLinks =
    user?.role === 'recruiter' || user?.role === 'admin'
      ? [
          { name: 'Dashboard', href: '/dashboard/recruiter', icon: LayoutDashboard },
          { name: 'My jobs', href: '/jobs', icon: Briefcase },
          { name: 'Review tasks', href: '/review-tasks', icon: FileText },
        ]
      : user?.role === 'reviewer'
        ? [
            { name: 'Review tasks', href: '/review-tasks', icon: FileText },
            { name: 'Jobs', href: '/jobs', icon: Briefcase },
          ]
        : [
            { name: 'Browse jobs', href: '/jobs', icon: Briefcase },
            { name: 'My applications', href: '/applications', icon: FileText },
          ]

  const handleUserMenuToggle = () => {
    setNoticesOpen(false)
    setUserMenuOpen((prev) => !prev)
  }

  const openNotice = async (notice: Notice) => {
    setNoticesOpen(false)
    if (!notice.read) {
      apiClient.patch(API_ENDPOINTS.notificationRead(notice.id)).catch(() => undefined)
      setNotices((current) => current.map((item) => (item.id === notice.id ? { ...item, read: true } : item)))
    }
    if (notice.application_id) navigate(`/applications/${notice.application_id}/status`)
  }
  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  const isActive = (href: string) =>
    href === '/'
      ? location.pathname === '/'
      : location.pathname === href || location.pathname.startsWith(`${href}/`)

  const navigation =
    user?.role === 'reviewer'
      ? reviewerNavigation
      : user?.role === 'recruiter' || user?.role === 'admin'
        ? recruiterNavigation
        : candidateNavigation

  const roleLabel =
    (user?.role ?? 'candidate').charAt(0).toUpperCase() +
    (user?.role ?? 'candidate').slice(1)

  const navItem = (item: NavItem) => {
    const active = isActive(item.href)
    return (
      <Link
        key={item.name}
        to={item.href}
        className={cn(
          'rounded-full px-3 py-1.5 text-sm font-medium whitespace-nowrap',
          active
            ? 'bg-white text-[var(--primary)] shadow-sm'
            : 'text-[var(--text-body)] hover:text-[var(--primary)]',
        )}
        aria-current={active ? 'page' : undefined}
      >
        <span>{item.name}</span>
      </Link>
    )
  }

  if (!isAuthenticated) {
    return (
      <header className='sticky top-0 z-50 h-16 border-b border-[var(--border)] bg-[var(--surface)]/80 backdrop-blur-xl'>
        <div className='flex w-full items-center justify-between px-4 sm:px-6 lg:px-8 h-full'>
          <Link to='/' className='flex items-center gap-2'>
            <span className='flex h-9 w-9 items-center justify-center rounded-md bg-[var(--primary)] text-white'>
              <Briefcase className='h-4 w-4' />
            </span>
            <span className='text-lg font-semibold tracking-tight text-[var(--text-primary)]'>VeriHire</span>
          </Link>
          <nav className='hidden items-center gap-1 md:flex'>
            <Link to='/' className='px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--primary)]'>Home</Link>
            <Link to='/login' className='px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--primary)]'>Find job</Link>
            <Link to='/login' className='px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--primary)]'>Employers</Link>
            <Link to='/about' className='px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--primary)]'>About</Link>
            <Link to='/contact' className='px-3 py-2 text-sm text-[var(--text-muted)] hover:text-[var(--primary)]'>Contact</Link>
          </nav>
          <div className='flex items-center gap-2'>
            <Link to='/login'>
              <Button variant='ghost' size='sm'>Sign in</Button>
            </Link>
            <Link to='/register'>
              <Button size='sm' className='px-5'>Create account</Button>
            </Link>
          </div>
        </div>
      </header>
    )
  }

  return (
    <div>
      <header className='sticky top-0 z-50 h-16 border-b border-[var(--border)] bg-white'>
        <div className='flex h-full w-full items-center gap-3 px-4 sm:px-6 lg:px-8'>
          <div className='flex shrink-0 items-center gap-3'>
            <Button variant='ghost' size='sm' className='md:hidden' onClick={() => setMobileMenuOpen(true)}>
              <span className='sr-only'>Open menu</span>
              <Menu className='h-5 w-5' />
            </Button>
            <Link to='/' className='flex items-center gap-2'>
              <span className='flex h-9 w-9 items-center justify-center rounded-md bg-[var(--primary)] text-white'>
                <Briefcase className='h-4 w-4' />
              </span>
              <span className='text-lg font-semibold tracking-tight text-[var(--text-primary)]'>VeriHire</span>
            </Link>
          </div>

          <nav className='hidden items-center gap-1 rounded-full bg-[var(--background)] p-1 md:flex'>
            {navigation.map((item) => navItem(item))}
          </nav>

          <form
            className='ml-auto hidden min-w-0 max-w-xs flex-1 items-center lg:flex'
            onSubmit={(event) => {
              event.preventDefault()
              navigate(`/jobs?q=${encodeURIComponent(jobQuery.trim())}`)
            }}
          >
            <label className='relative w-full'>
              <span className='sr-only'>Search jobs</span>
              <Search className='pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[var(--text-muted)]' />
              <input
                value={jobQuery}
                onChange={(event) => setJobQuery(event.target.value)}
                placeholder='Search jobs'
                className='h-9 w-full rounded-full border border-[var(--border)] bg-[var(--background)] pl-9 pr-3 text-sm outline-none focus:border-[var(--primary)]'
              />
            </label>
          </form>

          <div className='relative z-20 flex shrink-0 items-center gap-2 lg:ml-0 ml-auto'>
            <button
              className='relative p-2 rounded-[10px] text-[var(--text-muted)] hover:bg-[var(--primary-tint)] hover:text-[var(--primary)] transition-colors'
              aria-label='Notifications'
              aria-expanded={noticesOpen}
              onClick={() => {
                setUserMenuOpen(false)
                setNoticesOpen((open) => !open)
              }}
            >
              <Bell className='h-5 w-5' />
              {unread > 0 && (
                <span className='absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--danger)] px-1 text-[10px] font-bold text-white'>
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </button>
            {noticesOpen && (
              <div className='absolute right-0 top-14 w-[min(100vw-2rem,22rem)] rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-lg'>
                <div className='border-b border-[var(--border)] px-4 py-3'>
                  <p className='text-sm font-semibold'>Updates</p>
                  <p className='text-xs text-[var(--text-muted)]'>
                    {unread > 0 ? `${unread} unread` : 'You are caught up'}
                  </p>
                </div>
                <div className='max-h-80 overflow-y-auto p-2'>
                  {notices.length === 0 ? (
                    <p className='px-3 py-6 text-sm text-[var(--text-muted)]'>No updates yet. Status changes will show up here.</p>
                  ) : (
                    notices.slice(0, 6).map((notice) => (
                      <button
                        key={notice.id}
                        type='button'
                        onClick={() => openNotice(notice)}
                        className='w-full rounded-[10px] px-3 py-2.5 text-left hover:bg-[var(--primary-tint)]'
                      >
                        <p className='text-sm font-medium text-[var(--text-primary)]'>{notice.title}</p>
                        <p className='mt-0.5 line-clamp-2 text-xs text-[var(--text-muted)]'>{notice.body}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <Button
              variant='outline'
              size='sm'
              onClick={handleUserMenuToggle}
              className='flex max-w-[220px] items-center gap-2 border-[var(--border)] px-2 py-1.5 hover:bg-[var(--primary-tint)] sm:max-w-[260px]'
              aria-haspopup='true'
              aria-expanded={userMenuOpen}
            >
              <Avatar className='h-8 w-8 rounded-full bg-[var(--primary)] text-white'>
                <AvatarFallback className='bg-transparent text-xs font-bold text-white'>
                  {initials}
                </AvatarFallback>
              </Avatar>
              <span className='hidden min-w-0 text-left sm:block'>
                <span className='block truncate text-sm font-semibold text-[var(--text-primary)]' title={user?.full_name || shortName}>
                  {shortName}
                </span>
                <span className='block text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)]'>
                  {roleLabel}
                </span>
              </span>
              <ChevronDown className={cn('h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]', userMenuOpen && 'rotate-180')} />
            </Button>

            {userMenuOpen && (
              <div className='absolute right-0 top-14 w-[min(100vw-2rem,20rem)] overflow-hidden rounded-[16px] border border-[var(--border)] bg-[var(--surface)] shadow-lg'>
                <div className='bg-[var(--primary-tint)] px-4 py-4'>
                  <div className='flex items-start gap-3'>
                    <Avatar className='h-11 w-11 rounded-full bg-[var(--primary)] text-white'>
                      <AvatarFallback className='bg-transparent text-sm font-bold text-white'>{initials}</AvatarFallback>
                    </Avatar>
                    <div className='min-w-0 flex-1'>
                      <p className='text-sm font-bold leading-5 text-[var(--text-primary)]'>{shortName}</p>
                      <p className='mt-0.5 break-all text-xs leading-5 text-[var(--text-muted)]'>{user?.email}</p>
                      <Badge variant='outline' className='mt-2 bg-[var(--surface)] text-[10px]'>{roleLabel}</Badge>
                    </div>
                  </div>
                </div>
                <div className='p-2'>
                  {accountLinks.map((item) => {
                    const Icon = item.icon
                    return (
                      <button
                        key={item.href}
                        type='button'
                        onClick={() => { setUserMenuOpen(false); navigate(item.href) }}
                        className='flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--primary-tint)]'
                      >
                        <Icon className='h-4 w-4 text-[var(--primary)]' />
                        {item.name}
                      </button>
                    )
                  })}
                  <button
                    type='button'
                    onClick={() => { setUserMenuOpen(false); navigate('/profile') }}
                    className='flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--primary-tint)]'
                  >
                    <User className='h-4 w-4 text-[var(--primary)]' />
                    Profile
                  </button>
                  <button
                    type='button'
                    onClick={() => { setUserMenuOpen(false); navigate('/settings') }}
                    className='flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--primary-tint)]'
                  >
                    <Settings className='h-4 w-4 text-[var(--primary)]' />
                    Settings
                  </button>
                  <button
                    type='button'
                    onClick={handleLogout}
                    className='mt-1 flex w-full items-center gap-3 rounded-[10px] border-t border-[var(--border)] px-3 py-2.5 text-left text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-tint)]'
                  >
                    <LogOut className='h-4 w-4' />
                    Sign out
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {mobileMenuOpen && (
        <div className='fixed inset-0 z-[60] bg-[var(--surface)] md:hidden'>
          <div className='flex flex-col h-full'>
            <div className='p-6 border-b border-[var(--border)] flex items-center justify-between'>
              <Link to='/jobs' className='flex items-center gap-2.5' onClick={() => setMobileMenuOpen(false)}>
                <div className='h-8 w-8 rounded-[10px] bg-gradient-to-br from-[var(--primary)] to-[var(--teal)] flex items-center justify-center text-white shadow-[var(--glow)]'>
                  <svg className='h-4 w-4' fill='none' stroke='currentColor' viewBox='0 0 24 24'>
                    <path strokeLinecap='round' strokeLinejoin='round' strokeWidth='2' d='M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' />
                  </svg>
                </div>
                <span className='text-lg font-bold tracking-tight text-[var(--text-primary)]'>VeriHire</span>
              </Link>
              <Button variant='outline' size='sm' onClick={() => setMobileMenuOpen(false)}>
                Close
              </Button>
            </div>
            <nav className='flex-1 overflow-y-auto p-6 space-y-1'>
              {navigation.map((item) => {
                const Icon = item.icon as any
                const active = isActive(item.href)
                return (
                  <Link
                    key={item.name}
                    to={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={cn(
                      'flex items-center gap-3 px-4 py-3 rounded-[12px] text-sm font-medium transition-all duration-200',
                      active
                        ? 'bg-[var(--primary)] text-white shadow-[var(--glow)]'
                        : 'text-[var(--text-muted)] hover:bg-[var(--primary-tint)] hover:text-[var(--primary)]',
                    )}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon className='h-5 w-5' />
                    <span>{item.name}</span>
                  </Link>
                )
              })}
            </nav>
            <div className='p-6 border-t border-[var(--border)]'>
              <div className='flex items-center gap-3 px-3 py-3 rounded-[12px] bg-gradient-to-br from-[var(--primary-tint)] to-[var(--teal-tint)] mb-4'>
                <Avatar className='h-10 w-10 rounded-full bg-[var(--primary)] text-white'>
                  <AvatarFallback className='bg-transparent text-sm font-bold text-white'>
                    {initials}
                  </AvatarFallback>
                </Avatar>
                <div className='flex-1 min-w-0'>
                  <p className='text-sm font-bold text-[var(--text-primary)]'>{shortName}</p>
                  <p className='text-xs text-[var(--text-muted)] truncate'>{user?.email}</p>
                  <Badge variant='outline' className='mt-1 text-[10px] px-2 py-0.5 bg-white/60 backdrop-blur-sm'>
                    {roleLabel}
                  </Badge>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className='w-full text-left px-3 py-2.5 text-sm font-medium text-[var(--danger)] hover:bg-[var(--danger-tint)] rounded-[10px] transition-colors flex items-center gap-3'
              >
                <LogOut className='h-4 w-4' />
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
