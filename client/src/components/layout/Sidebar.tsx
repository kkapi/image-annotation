import { NavLink, Link, useNavigate } from "react-router-dom"
import {
  ImageIcon,
  ClockIcon,
  LayoutDashboardIcon,
  KeyIcon,
  UserIcon,
  LogOutIcon,
  XIcon,
} from "lucide-react"
import { useAuthStore } from "@/store/auth"
import { cn } from "@/lib/utils"

const navItems = [
  { to: "/annotate", icon: ImageIcon, label: "Аннотация" },
  { to: "/history", icon: ClockIcon, label: "История" },
  { to: "/dashboard", icon: LayoutDashboardIcon, label: "Дашборд" },
]

const settingsItems = [
  { to: "/settings/keys", icon: KeyIcon, label: "API-ключи" },
  { to: "/settings/profile", icon: UserIcon, label: "Профиль" },
]

function NavItem({
  to,
  icon: Icon,
  label,
  onClick,
}: {
  to: string
  icon: React.ElementType
  label: string
  onClick?: () => void
}) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-white/15 text-white"
            : "text-white/60 hover:bg-white/10 hover:text-white"
        )
      }
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </NavLink>
  )
}

interface SidebarProps {
  open?: boolean
  onClose?: () => void
}

export function Sidebar({ open = false, onClose }: SidebarProps) {
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    clearAuth()
    navigate("/login")
  }

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "U"

  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-50 flex h-screen w-60 shrink-0 flex-col bg-sidebar",
        "transition-transform duration-200 ease-in-out",
        "md:relative md:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full"
      )}
    >
      {/* Лого */}
      <div className="flex h-14 items-center justify-between border-b border-white/10 px-4">
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md transition-opacity hover:opacity-75"
        >
          <div className="flex size-7 items-center justify-center rounded bg-white/15">
            <ImageIcon className="size-4 text-white" />
          </div>
          <span className="text-sm font-semibold tracking-tight text-white">
            ImageAnnotator
          </span>
        </Link>
        <button
          onClick={onClose}
          className="rounded p-1 text-white/50 transition-colors hover:bg-white/10 hover:text-white md:hidden"
          aria-label="Закрыть меню"
        >
          <XIcon className="size-4" />
        </button>
      </div>

      {/* Основная навигация */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-0.5">
          {navItems.map((item) => (
            <NavItem key={item.to} {...item} onClick={onClose} />
          ))}
        </div>

        <div className="my-4 h-px bg-white/10" />

        <p className="mb-1.5 px-3 text-[10px] font-semibold uppercase tracking-widest text-white/35">
          Настройки
        </p>
        <div className="space-y-0.5">
          {settingsItems.map((item) => (
            <NavItem key={item.to} {...item} onClick={onClose} />
          ))}
        </div>
      </nav>

      {/* Пользователь */}
      <div className="border-t border-white/10 p-3">
        <div className="flex items-center gap-3 rounded-md px-2 py-2">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-white/20 text-xs font-bold text-white">
            {userInitial}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-none text-white">
              {user?.email ?? "Пользователь"}
            </p>
            <p className="mt-0.5 truncate text-xs text-white/45">
              {user?.tier === "pro" ? "Pro" : "Бесплатный"}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Выйти"
            className="rounded p-1.5 text-white/45 transition-colors hover:bg-white/10 hover:text-white"
          >
            <LogOutIcon className="size-4" />
          </button>
        </div>
      </div>
    </aside>
  )
}
