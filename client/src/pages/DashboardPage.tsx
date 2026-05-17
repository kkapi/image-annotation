import { useQuery } from "@tanstack/react-query"
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts"
import { ImageIcon, TagIcon, TrendingUpIcon, ClockIcon, Loader2Icon } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { usageApi, type DailyStat } from "@/lib/api"

function formatDay(iso: string): string {
  const d = new Date(iso)
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" })
}

export function DashboardPage() {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["usage"],
    queryFn: () => usageApi.get().then((r) => r.data),
  })

  const annotationsPerDay = (data?.daily_stats ?? []).map((s: DailyStat) => ({
    day: formatDay(s.day),
    count: s.count,
  }))

  const scorePerDay = (data?.daily_stats ?? []).map((s: DailyStat) => ({
    day: formatDay(s.day),
    score: s.avg_score,
  }))

  const statCards = data
    ? [
        {
          label: "Аннотаций всего",
          value: String(data.total_annotations),
          icon: ImageIcon,
          sub: `+${data.week_annotations} за последние 7 дней`,
        },
        {
          label: "Использовано сегодня",
          value: `${data.daily_used} / ${data.daily_limit}`,
          icon: TagIcon,
          sub: `Осталось ${data.daily_remaining} запросов`,
        },
        {
          label: "Средний score",
          value: data.avg_consistency_score.toFixed(2),
          icon: TrendingUpIcon,
          sub: "За последние 7 дней",
        },
        {
          label: "Среднее время",
          value: `${(data.avg_inference_time_ms / 1000).toFixed(1)} с`,
          icon: ClockIcon,
          sub: "Время инференса",
        },
      ]
    : []

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold">Дашборд</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Статистика использования системы аннотации
        </p>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-24">
          <Loader2Icon className="size-8 animate-spin text-muted-foreground" />
        </div>
      )}

      {isError && (
        <div className="py-12 text-center text-sm text-destructive">
          Не удалось загрузить статистику
        </div>
      )}

      {data && (
        <>
          {/* Карточки */}
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {statCards.map((card) => (
              <Card key={card.label}>
                <CardContent className="pt-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm text-muted-foreground">{card.label}</p>
                      <p className="mt-1 text-2xl font-bold">{card.value}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{card.sub}</p>
                    </div>
                    <div className="rounded-lg bg-muted p-2">
                      <card.icon className="size-4 text-muted-foreground" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Графики */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Аннотации по дням</CardTitle>
                <CardDescription>Количество обработанных изображений за последние 7 дней</CardDescription>
              </CardHeader>
              <CardContent>
                {annotationsPerDay.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
                    Нет данных за последние 7 дней
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={annotationsPerDay} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11 }} axisLine={false} tickLine={false} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }}
                        formatter={(v) => [`${v}`, "Аннотаций"]}
                      />
                      <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="text-base">Средний Consistency Score</CardTitle>
                <CardDescription>Динамика качества аннотаций за последние 7 дней</CardDescription>
              </CardHeader>
              <CardContent>
                {scorePerDay.length === 0 ? (
                  <div className="flex h-[220px] items-center justify-center text-sm text-muted-foreground">
                    Нет данных за последние 7 дней
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height={220}>
                    <LineChart data={scorePerDay} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                      <XAxis dataKey="day" tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis domain={[0, 1]} tick={{ fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        contentStyle={{ borderRadius: "8px", border: "1px solid hsl(var(--border))", fontSize: "12px" }}
                        formatter={(v) => [(v as number).toFixed(2), "Score"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="hsl(var(--primary))"
                        strokeWidth={2}
                        dot={{ r: 4, fill: "hsl(var(--primary))" }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  )
}
