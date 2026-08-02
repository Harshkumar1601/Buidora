import { createContext, useContext, useState, useEffect, useCallback } from 'react'
import { authService } from '../services/authService'

const AuthContext = createContext(null)

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  // Load user from token on mount
  useEffect(() => {
    const initAuth = async () => {
      const token = localStorage.getItem('buildora_token')
      if (!token) {
        setIsLoading(false)
        return
      }
      try {
        const res = await authService.getMe()
        if (res.data?.data) {
          setUser(res.data.data)
          setIsAuthenticated(true)
        }
      } catch {
        localStorage.removeItem('buildora_token')
      } finally {
        setIsLoading(false)
      }
    }
    initAuth()
  }, [])

  const login = useCallback(async (email, password) => {
    const res = await authService.login({ email, password })
    const { token, user: userData } = res.data.data
    localStorage.setItem('buildora_token', token)
    setUser(userData)
    setIsAuthenticated(true)
    return userData
  }, [])

  const register = useCallback(async (formData) => {
    const res = await authService.register(formData)
    const { token, user: userData } = res.data.data
    localStorage.setItem('buildora_token', token)
    setUser(userData)
    setIsAuthenticated(true)
    return userData
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('buildora_token')
    setUser(null)
    setIsAuthenticated(false)
  }, [])

  const updateUser = useCallback((updatedUser) => {
    setUser(updatedUser)
  }, [])

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated,
        login,
        register,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used within AuthProvider')
  return context
}

export default AuthContext
