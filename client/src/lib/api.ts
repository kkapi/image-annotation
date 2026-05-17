import axios from "axios"
import { useAuthStore } from "@/store/auth"

export const API_BASE_URL = "http://localhost:8000"

export const api = axios.create({
  baseURL: API_BASE_URL,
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
  image_url: string | null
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

export interface AnnotationListResponse {
  items: AnnotationResponse[]
  total: number
  page: number
  page_size: number
}

export const historyApi = {
  list: (params: { limit?: number; offset?: number } = {}) =>
    api.get<AnnotationListResponse>("/api/v1/annotations", { params }),
  get: (id: number) => api.get<AnnotationResponse>(`/api/v1/annotations/${id}`),
  export: async (format: "csv" | "json") => {
    const response = await api.get("/api/v1/annotations/export", {
      params: { format },
      responseType: "blob",
    })
    const url = URL.createObjectURL(response.data)
    const a = document.createElement("a")
    a.href = url
    a.download = `annotations.${format}`
    a.click()
    URL.revokeObjectURL(url)
  },
}

export interface ApiKeyResponse {
  id: number
  name: string
  key: string | null
  key_prefix: string
  created_at: string
  last_used_at: string | null
  is_active: boolean
}

export const keysApi = {
  list: () => api.get<ApiKeyResponse[]>("/api/v1/keys"),
  create: (name: string) => api.post<ApiKeyResponse>("/api/v1/keys", { name }),
  delete: (id: number) => api.delete(`/api/v1/keys/${id}`),
}

export interface DailyStat {
  day: string
  count: number
  avg_score: number
}

export interface UsageResponse {
  daily_limit: number
  daily_used: number
  daily_remaining: number
  total_annotations: number
  week_annotations: number
  avg_consistency_score: number
  avg_inference_time_ms: number
  daily_stats: DailyStat[]
}

export const usageApi = {
  get: () => api.get<UsageResponse>("/api/v1/usage"),
}

export const healthApi = {
  check: () => api.get<HealthResponse>("/api/v1/health"),
}
