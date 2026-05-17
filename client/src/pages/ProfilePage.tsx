import { useQuery } from "@tanstack/react-query"
import { UserIcon, CalendarIcon, StarIcon } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { useAuthStore } from "@/store/auth"
import { usageApi } from "@/lib/api"

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

export function ProfilePage() {
  const { user } = useAuthStore()

  const { data: usage } = useQuery({
    queryKey: ["usage"],
    queryFn: () => usageApi.get().then((r) => r.data),
  })

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "U"
  const joinDate = user?.created_at ? formatDate(user.created_at) : "—"

  const usageToday = usage?.daily_used ?? 0
  const usageLimit = user?.tier === "pro" ? null : (usage?.daily_limit ?? 100)
  const usagePercent = usageLimit ? Math.round((usageToday / usageLimit) * 100) : 0

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold">Профиль</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Информация о вашем аккаунте
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Карточка пользователя */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Данные аккаунта</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Аватар + имя */}
            <div className="flex items-center gap-4">
              <Avatar size="lg">
                <AvatarFallback>{userInitial}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium">{user?.email ?? "—"}</p>
                <div className="mt-1 flex items-center gap-1.5">
                  <Badge variant={user?.tier === "pro" ? "default" : "secondary"}>
                    {user?.tier === "pro" ? "Pro" : "Free"}
                  </Badge>
                  {user?.is_active && (
                    <span className="inline-flex items-center gap-1 text-xs text-green-700">
                      <span className="size-1.5 rounded-full bg-green-500" />
                      Активен
                    </span>
                  )}
                </div>
              </div>
            </div>

            <Separator />

            {/* Детали */}
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
                  <UserIcon className="size-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Email</p>
                  <p className="font-medium">{user?.email ?? "—"}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
                  <StarIcon className="size-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Тариф</p>
                  <p className="font-medium">
                    {user?.tier === "pro" ? "Pro — без ограничений" : "Free — 50 запросов/сутки"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex size-8 items-center justify-center rounded-lg bg-muted">
                  <CalendarIcon className="size-4 text-muted-foreground" />
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Дата регистрации</p>
                  <p className="font-medium">{joinDate}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Карточка использования */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Использование квоты</CardTitle>
            <CardDescription>Статистика за сегодня</CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Запросов сегодня</span>
                <span className="font-medium">
                  {usageToday}
                  {usageLimit ? ` / ${usageLimit}` : " (без лимита)"}
                </span>
              </div>
              {usageLimit ? (
                <Progress value={usagePercent} />
              ) : (
                <div className="h-1 w-full rounded-full bg-muted" />
              )}
              {usageLimit && (
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Осталось {usageLimit - usageToday} запросов до конца суток
                </p>
              )}
            </div>

            <Separator />

            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Всего аннотаций</span>
                <span className="font-medium">{usage?.total_annotations ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">За последние 7 дней</span>
                <span className="font-medium">{usage?.week_annotations ?? "—"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Средний score</span>
                <span className="font-medium">
                  {usage ? usage.avg_consistency_score.toFixed(2) : "—"}
                </span>
              </div>
            </div>

            {user?.tier === "free" && (
              <>
                <Separator />
                <div className="rounded-lg bg-primary/5 px-4 py-3 text-sm">
                  <p className="font-medium">Перейдите на Pro</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Снимите ограничения на количество запросов и получите приоритетную обработку
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
