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
import {
  ImageIcon,
  TagIcon,
  TrendingUpIcon,
  ClockIcon,
  Loader2Icon,
  CalendarDaysIcon,
  StarIcon,
  ActivityIcon,
  CheckCircle2Icon,
  BrainIcon,
  DatabaseIcon,
  ScaleIcon,
} from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { usageApi, type DailyStat } from "@/lib/api"

const PIPELINE_COMPONENTS = [
  {
    icon: TagIcon,
    title: "RAM++ + ru-CLIP",
    role: "Теггер",
    description: "Генерация тегов на русском языке через англоязычный RAM++ и кросс-лингвальный ru-CLIP",
    model: "xinyu1205/recognize-anything-plus-model",
  },
  {
    icon: BrainIcon,
    title: "Qwen2.5-VL-3B",
    role: "Каптионер",
    description: "Генерация текстового описания изображения на русском языке (4-bit квантование)",
    model: "Qwen/Qwen2.5-VL-3B-Instruct",
  },
  {
    icon: ScaleIcon,
    title: "mCLIP",
    role: "Согласователь",
    description: "Кросс-модальное согласование тегов и описания, вычисление consistency score",
    model: "clip-ViT-B-32-multilingual-v1",
  },
  {
    icon: DatabaseIcon,
    title: "ChromaDB",
    role: "RAG-индекс",
    description: "Векторный индекс эталонных аннотаций для few-shot контекста в промпте Qwen",
    model: "chromadb (embedded)",
  },
]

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

  const dailyStats: DailyStat[] = data?.daily_stats ?? []
  const activeDays = dailyStats.filter((s) => s.count > 0).length
  const bestDay = dailyStats.reduce<DailyStat | null>(
    (best, s) => (!best || s.count > best.count ? s : best),
    null,
  )
  const scoreTrend =
    dailyStats.length >= 2
      ? dailyStats[dailyStats.length - 1].avg_score - dailyStats[0].avg_score
      : null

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
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-5xl">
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
                        contentStyle={{ borderRadius: "6px", border: "1px solid #e5e7eb", fontSize: "12px" }}
                        formatter={(v) => [`${v}`, "Аннотаций"]}
                      />
                      <Bar dataKey="count" fill="#02346f" radius={[4, 4, 0, 0]} />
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
                        contentStyle={{ borderRadius: "6px", border: "1px solid #e5e7eb", fontSize: "12px" }}
                        formatter={(v) => [(v as number).toFixed(2), "Score"]}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        stroke="#02346f"
                        strokeWidth={2}
                        dot={{ r: 4, fill: "#02346f" }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Сводка за 7 дней */}
          {dailyStats.length > 0 && (
            <>
              <Separator className="my-8" />
              <div className="mb-4">
                <h2 className="font-heading text-lg font-semibold">Сводка за 7 дней</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Ключевые показатели периода</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <CalendarDaysIcon className="size-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Активных дней</p>
                        <p className="mt-0.5 text-2xl font-bold">{activeDays}</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">из 7 в периоде</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <StarIcon className="size-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Лучший день</p>
                        <p className="mt-0.5 text-2xl font-bold">
                          {bestDay ? bestDay.count : "—"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {bestDay ? formatDay(bestDay.day) : "нет данных"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardContent className="pt-4">
                    <div className="flex items-start gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                        <ActivityIcon className="size-4 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="text-xs text-muted-foreground">Тренд score</p>
                        <p className="mt-0.5 text-2xl font-bold">
                          {scoreTrend !== null
                            ? `${scoreTrend >= 0 ? "+" : ""}${scoreTrend.toFixed(2)}`
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {scoreTrend === null
                            ? "недостаточно данных"
                            : scoreTrend >= 0
                              ? "качество растёт"
                              : "качество снижается"}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </>
          )}
        </>
      )}

      {/* Компоненты пайплайна — всегда видны */}
      <Separator className="my-8" />
      <div className="mb-4">
        <h2 className="font-heading text-lg font-semibold">Компоненты системы</h2>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Четыре модуля двухпотокового пайплайна аннотации
        </p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {PIPELINE_COMPONENTS.map((comp) => (
          <Card key={comp.title}>
            <CardContent className="pt-4">
              <div className="flex gap-4">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                  <comp.icon className="size-5 text-muted-foreground" />
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading font-semibold">{comp.title}</p>
                    <Badge variant="secondary" className="text-xs">{comp.role}</Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-green-700">
                      <CheckCircle2Icon className="size-3" />
                      Активен
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                    {comp.description}
                  </p>
                  <p className="mt-1.5 truncate font-mono text-xs text-muted-foreground/70">
                    {comp.model}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      </div>
    </div>
  )
}
