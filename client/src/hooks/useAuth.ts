import { useState } from "react"
import { useNavigate } from "react-router-dom"
import { authApi } from "@/lib/api"
import { useAuthStore } from "@/store/auth"

export function useAuth() {
  const { user, accessToken, setAuth, clearAuth } = useAuthStore()
  const navigate = useNavigate()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const login = async (email: string, password: string) => {
    setIsLoading(true)
    setError(null)
    try {
      const { data: tokens } = await authApi.login(email, password)
      // me() вызываем с токеном напрямую — store ещё не обновлён
      const { data: userData } = await authApi.me(tokens.access_token)
      setAuth(userData, tokens.access_token, tokens.refresh_token)
      navigate("/annotate")
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Неверный email или пароль"
      setError(message)
    } finally {
      setIsLoading(false)
    }
  }

  const register = async (email: string, password: string) => {
    setIsLoading(true)
    setError(null)
    try {
      await authApi.register(email, password)
      const { data: tokens } = await authApi.login(email, password)
      const { data: userData } = await authApi.me(tokens.access_token)
      setAuth(userData, tokens.access_token, tokens.refresh_token)
      navigate("/annotate")
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Ошибка регистрации. Возможно, email уже используется."
      setError(message)
    } finally {
      setIsLoading(false)
    }
  }

  const logout = () => {
    clearAuth()
    navigate("/login")
  }

  return {
    user,
    isAuthenticated: !!accessToken,
    isLoading,
    error,
    login,
    register,
    logout,
  }
}
