import { NavLink, useNavigate } from "react-router-dom"
import {
  ImageIcon,
  ClockIcon,
  LayoutDashboardIcon,
  KeyIcon,
  UserIcon,
  LogOutIcon,
} from "lucide-react"
import { Separator } from "@/components/ui/separator"
import { Button } from "@/components/ui/button"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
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
}: {
  to: string
  icon: React.ElementType
  label: string
}) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
          isActive
            ? "bg-primary text-primary-foreground"
            : "text-muted-foreground hover:bg-muted hover:text-foreground"
        )
      }
    >
      <Icon className="size-4 shrink-0" />
      {label}
    </NavLink>
  )
}

export function Sidebar() {
  const { user, clearAuth } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    clearAuth()
    navigate("/login")
  }

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "U"

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r bg-background">
      {/* Лого */}
      <div className="flex h-14 items-center gap-2 border-b px-4">
        <ImageIcon className="size-5 text-primary" />
        <span className="font-heading text-base font-semibold">ImageAnnotator</span>
      </div>

      {/* Основная навигация */}
      <nav className="flex-1 overflow-y-auto px-3 py-4">
        <div className="space-y-1">
          {navItems.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </div>

        <Separator className="my-4" />

        <p className="mb-2 px-3 text-xs font-medium text-muted-foreground uppercase tracking-wider">
          Настройки
        </p>
        <div className="space-y-1">
          {settingsItems.map((item) => (
            <NavItem key={item.to} {...item} />
          ))}
        </div>
      </nav>

      {/* Пользователь внизу */}
      <div className="border-t p-3">
        <div className="flex items-center gap-3 rounded-lg px-2 py-2">
          <Avatar size="sm">
            <AvatarFallback>{userInitial}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium leading-none">
              {user?.email ?? "Пользователь"}
            </p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {user?.tier === "pro" ? "Pro" : "Бесплатный"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={handleLogout}
            title="Выйти"
          >
            <LogOutIcon className="size-4" />
          </Button>
        </div>
      </div>
    </aside>
  )
}
