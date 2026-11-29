import {
  createContext,
  useContext,
  useState,
  useEffect,
  type ReactNode,
} from 'react'
import apiClient, { API_ENDPOINTS } from '@/api/client'

interface User {
  id: number
  email: string
  full_name: string | null
  role: string
  is_active: boolean
  is_verified: boolean
}

interface AuthContextType {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<User>
  register: (
    email: string,
    password: string,
    full_name: string,
    role?: string
  ) => Promise<{ verification_email_sent?: boolean; role?: string }>
  logout: () => void
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('access_token')
    if (token) {
      apiClient
        .get(API_ENDPOINTS.authMe)
        .then((res) => setUser(res.data))
        .catch(() => {
          localStorage.removeItem('access_token')
          setUser(null)
        })
        .finally(() => setIsLoading(false))
    } else {
      setIsLoading(false)
    }
  }, [])

  const login = async (email: string, password: string) => {
    const res = await apiClient.post(API_ENDPOINTS.authLogin, {
      email,
      password,
    })
    const { access_token, refresh_token } = res.data
    localStorage.setItem('access_token', access_token)
    localStorage.setItem('refresh_token', refresh_token)
    const me = await apiClient.get<User>(API_ENDPOINTS.authMe)
    setUser(me.data)
    return me.data
  }

  const register = async (
    email: string,
    password: string,
    full_name: string,
    role = 'candidate'
  ) => {
    const res = await apiClient.post(API_ENDPOINTS.authRegister, {
      email,
      password,
      full_name,
      role,
    })
    return res.data as { verification_email_sent?: boolean; role?: string }
  }

  const logout = () => {
    localStorage.removeItem('access_token')
    localStorage.removeItem('refresh_token')
    setUser(null)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
