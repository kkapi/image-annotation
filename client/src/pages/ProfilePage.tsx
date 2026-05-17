import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  UserIcon,
  CalendarIcon,
  StarIcon,
  CheckIcon,
  ZapIcon,
  LockIcon,
  InfinityIcon,
  HeadphonesIcon,
  KeyRoundIcon,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Separator } from "@/components/ui/separator"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { useAuthStore } from "@/store/auth"
import { usageApi } from "@/lib/api"

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("ru-RU", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  })
}

const FREE_FEATURES = [
  { label: "50 аннотаций в сутки", included: true },
  { label: "История запросов (30 дней)", included: true },
  { label: "Экспорт в CSV и JSON", included: true },
  { label: "REST API с ключами", included: true },
  { label: "Безлимитные аннотации", included: false },
  { label: "Приоритетная обработка", included: false },
  { label: "Расширенная история (365 дней)", included: false },
  { label: "Приоритетная поддержка", included: false },
]

const PRO_FEATURES = [
  { icon: InfinityIcon, label: "Безлимитные аннотации", desc: "Без суточных ограничений на количество запросов" },
  { icon: ZapIcon, label: "Приоритетная обработка", desc: "Ваши задачи обрабатываются в первую очередь" },
  { icon: KeyRoundIcon, label: "Расширенный API-доступ", desc: "Неограниченное количество API-ключей" },
  { icon: HeadphonesIcon, label: "Приоритетная поддержка", desc: "Ответ в течение 24 часов" },
]

const TEST_CARDS = [
  { number: "4242 4242 4242 4242", result: "Успешная оплата" },
  { number: "4000 0000 0000 0002", result: "Карта отклонена" },
  { number: "4000 0025 2000 3155", result: "3D Secure проверка" },
]

export function ProfilePage() {
  const { user } = useAuthStore()
  const [upgradeOpen, setUpgradeOpen] = useState(false)
  const [paying, setPaying] = useState(false)
  const [paid, setPaid] = useState(false)

  const { data: usage } = useQuery({
    queryKey: ["usage"],
    queryFn: () => usageApi.get().then((r) => r.data),
  })

  const userInitial = user?.email?.charAt(0).toUpperCase() ?? "U"
  const joinDate = user?.created_at ? formatDate(user.created_at) : "—"

  const usageToday = usage?.daily_used ?? 0
  const usageLimit = user?.tier === "pro" ? null : (usage?.daily_limit ?? 100)
  const usagePercent = usageLimit ? Math.round((usageToday / usageLimit) * 100) : 0

  function handlePay() {
    setPaying(true)
    setTimeout(() => {
      setPaying(false)
      setPaid(true)
    }, 1800)
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-5xl">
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
            </CardContent>
          </Card>
        </div>

        {/* Сравнение тарифов */}
        <Separator className="my-8" />
        <div className="mb-6">
          <h2 className="font-heading text-lg font-semibold">Тарифные планы</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">Выберите подходящий план</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* Free */}
          <Card className={user?.tier === "free" ? "ring-2 ring-primary" : ""}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Free</CardTitle>
                {user?.tier === "free" && <Badge variant="default">Текущий план</Badge>}
              </div>
              <p className="text-2xl font-bold">
                0 ₽
                <span className="text-sm font-normal text-muted-foreground"> / мес</span>
              </p>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2">
                {FREE_FEATURES.map((f) => (
                  <li key={f.label} className="flex items-center gap-2 text-sm">
                    {f.included ? (
                      <CheckIcon className="size-4 shrink-0 text-green-600" />
                    ) : (
                      <LockIcon className="size-4 shrink-0 text-muted-foreground/40" />
                    )}
                    <span className={f.included ? "" : "text-muted-foreground/60"}>
                      {f.label}
                    </span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          {/* Pro */}
          <Card className={user?.tier === "pro" ? "ring-2 ring-primary" : "border-primary/30 bg-primary/[0.02]"}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Pro</CardTitle>
                {user?.tier === "pro" ? (
                  <Badge variant="default">Текущий план</Badge>
                ) : (
                  <Badge variant="secondary">Рекомендуем</Badge>
                )}
              </div>
              <p className="text-2xl font-bold">
                990 ₽
                <span className="text-sm font-normal text-muted-foreground"> / мес</span>
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <ul className="space-y-2">
                {FREE_FEATURES.map((f) => (
                  <li key={f.label} className="flex items-center gap-2 text-sm">
                    <CheckIcon className="size-4 shrink-0 text-green-600" />
                    <span>{f.label}</span>
                  </li>
                ))}
              </ul>
              {user?.tier !== "pro" && (
                <Button className="w-full" onClick={() => setUpgradeOpen(true)}>
                  <ZapIcon className="size-4" />
                  Перейти на Pro
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Pro преимущества */}
        {user?.tier !== "pro" && (
          <>
            <Separator className="my-8" />
            <div className="mb-6">
              <h2 className="font-heading text-lg font-semibold">Что даёт Pro</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                Возможности профессионального тарифа
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {PRO_FEATURES.map((f) => (
                <Card key={f.label}>
                  <CardContent className="pt-4">
                    <div className="flex gap-4">
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
                        <f.icon className="size-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-heading font-semibold">{f.label}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{f.desc}</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}
      </div>

      {/* Диалог оплаты (тестовый) */}
      <Dialog open={upgradeOpen} onOpenChange={(v) => { setUpgradeOpen(v); if (!v) setPaid(false) }}>
        <DialogContent className="max-w-md">
          {paid ? (
            <>
              <DialogHeader>
                <DialogTitle>Оплата прошла успешно</DialogTitle>
                <DialogDescription>
                  Ваш аккаунт обновлён до Pro. Перезайдите в систему, чтобы изменения вступили в силу.
                </DialogDescription>
              </DialogHeader>
              <div className="flex justify-center py-4">
                <div className="flex size-16 items-center justify-center rounded-full bg-green-100">
                  <CheckIcon className="size-8 text-green-600" />
                </div>
              </div>
              <Button className="w-full" onClick={() => setUpgradeOpen(false)}>Закрыть</Button>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>Подключить Pro</DialogTitle>
                <DialogDescription>
                  Тестовый режим оплаты — реальные деньги не списываются
                </DialogDescription>
              </DialogHeader>

              <div className="rounded-lg border bg-muted/40 p-4 text-sm">
                <p className="mb-2 font-medium">Тестовые карты Stripe</p>
                <div className="space-y-1.5">
                  {TEST_CARDS.map((c) => (
                    <div key={c.number} className="flex items-center justify-between gap-2">
                      <code className="font-mono text-xs">{c.number}</code>
                      <span className="shrink-0 text-xs text-muted-foreground">{c.result}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Срок: любой в будущем · CVV: любые 3 цифры
                </p>
              </div>

              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Тариф</span>
                  <span className="font-medium">Pro</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Период</span>
                  <span className="font-medium">1 месяц</span>
                </div>
                <Separator />
                <div className="flex justify-between font-medium">
                  <span>Итого</span>
                  <span>990 ₽</span>
                </div>
              </div>

              <Button className="w-full" onClick={handlePay} disabled={paying}>
                {paying ? (
                  <span className="flex items-center gap-2">
                    <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Обработка...
                  </span>
                ) : (
                  "Оплатить 990 ₽"
                )}
              </Button>
              <p className="text-center text-xs text-muted-foreground">
                Тестовый режим — Stripe Test Mode
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
