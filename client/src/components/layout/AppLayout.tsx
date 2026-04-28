import { Outlet, Navigate } from "react-router-dom"
import { Sidebar } from "@/components/layout/Sidebar"
import { useAuthStore } from "@/store/auth"

export function AppLayout() {
  const { accessToken } = useAuthStore()

  if (!accessToken) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-y-auto bg-muted/20">
        <Outlet />
      </main>
    </div>
  )
}
