import axios from "axios"
import { useAuthStore } from "@/store/auth"

export const api = axios.create({
  baseURL: "http://localhost:8000",
  headers: {
    "Content-Type": "application/json",
  },
})

// Request interceptor: добавляем Authorization header если есть токен
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Response interceptor: при 401 пробуем обновить токен
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true

      const refreshToken = useAuthStore.getState().refreshToken
      if (!refreshToken) {
        useAuthStore.getState().clearAuth()
        window.location.href = "/login"
        return Promise.reject(error)
      }

      try {
        const { data } = await axios.post("http://localhost:8000/api/v1/auth/refresh", {
          refresh_token: refreshToken,
        })

        const { access_token, refresh_token } = data
        const currentUser = useAuthStore.getState().user

        useAuthStore.getState().setAuth(currentUser, access_token, refresh_token)

        originalRequest.headers.Authorization = `Bearer ${access_token}`
        return api(originalRequest)
      } catch {
        useAuthStore.getState().clearAuth()
        window.location.href = "/login"
        return Promise.reject(error)
      }
    }

    return Promise.reject(error)
  }
)

// Типы для API
export interface User {
  id: number
  email: string
  tier: "free" | "pro"
  is_active: boolean
  created_at: string
}

export interface TokenResponse {
  access_token: string
  refresh_token: string
  token_type: string
}

export interface Tag {
  name: string
  name_en: string
  score: number
  source: string
}

export interface AnnotationResponse {
  id: number
  caption_ru: string
  tags: Tag[]
  consistency_score: number
  rag_used: boolean
  inference_time_ms: number
  pipeline_version: string
  created_at: string
}

export interface HealthResponse {
  status: string
  version: string
  ml_mode: string
}

// API функции
export const authApi = {
  register: (email: string, password: string) =>
    api.post<User>("/api/v1/auth/register", { email, password }),

  login: (email: string, password: string) =>
    api.post<TokenResponse>("/api/v1/auth/login", { email, password }),

  refresh: (refreshToken: string) =>
    api.post<TokenResponse>("/api/v1/auth/refresh", { refresh_token: refreshToken }),

  me: (token?: string) =>
    api.get<User>("/api/v1/auth/me", {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    }),
}

export const annotationApi = {
  annotate: (file: File) => {
    const formData = new FormData()
    formData.append("file", file)
    return api.post<AnnotationResponse>("/api/v1/annotate", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    })
  },
}

export const healthApi = {
  check: () => api.get<HealthResponse>("/api/v1/health"),
}
