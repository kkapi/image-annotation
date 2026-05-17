import { useState } from "react"
import { Outlet, Navigate } from "react-router-dom"
import { MenuIcon, ImageIcon } from "lucide-react"
import { Link } from "react-router-dom"
import { Sidebar } from "@/components/layout/Sidebar"
import { useAuthStore } from "@/store/auth"

export function AppLayout() {
  const { accessToken } = useAuthStore()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (!accessToken) {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="flex h-screen overflow-hidden">
      {/* Мобильный хедер */}
      <header className="fixed left-0 right-0 top-0 z-40 flex h-14 items-center gap-3 border-b border-white/10 bg-sidebar px-4 md:hidden">
        <button
          onClick={() => setSidebarOpen(true)}
          className="text-white/70 transition-colors hover:text-white"
          aria-label="Открыть меню"
        >
          <MenuIcon className="size-5" />
        </button>
        <Link to="/" className="flex items-center gap-2 transition-opacity hover:opacity-75">
          <div className="flex size-6 items-center justify-center rounded bg-white/15">
            <ImageIcon className="size-3.5 text-white" />
          </div>
          <span className="text-sm font-semibold text-white">ImageAnnotator</span>
        </Link>
      </header>

      {/* Оверлей для мобильного сайдбара */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <main className="flex-1 overflow-y-auto bg-muted/30 pt-14 md:pt-0">
        <Outlet />
      </main>
    </div>
  )
}
