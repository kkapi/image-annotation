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
import { ImageIcon, TagIcon, TrendingUpIcon, ClockIcon } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"

const annotationsPerDay = [
  { day: "22 апр", count: 4 },
  { day: "23 апр", count: 7 },
  { day: "24 апр", count: 3 },
  { day: "25 апр", count: 9 },
  { day: "26 апр", count: 6 },
  { day: "27 апр", count: 11 },
  { day: "28 апр", count: 5 },
]

const scorePerDay = [
  { day: "22 апр", score: 0.72 },
  { day: "23 апр", score: 0.68 },
  { day: "24 апр", score: 0.81 },
  { day: "25 апр", score: 0.75 },
  { day: "26 апр", score: 0.79 },
  { day: "27 апр", score: 0.83 },
  { day: "28 апр", score: 0.77 },
]

const statCards = [
  {
    label: "Аннотаций всего",
    value: "45",
    icon: ImageIcon,
    sub: "+11 за последние 7 дней",
  },
  {
    label: "Уникальных тегов",
    value: "238",
    icon: TagIcon,
    sub: "Сгенерировано системой",
  },
  {
    label: "Средний score",
    value: "0.76",
    icon: TrendingUpIcon,
    sub: "За последние 7 дней",
  },
  {
    label: "Среднее время",
    value: "8.3 с",
    icon: ClockIcon,
    sub: "Время инференса",
  },
]

export function DashboardPage() {
  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold">Дашборд</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Статистика использования системы аннотации
        </p>
      </div>

      {/* Карточки со статистикой */}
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
        {/* Bar chart: аннотации по дням */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Аннотации по дням</CardTitle>
            <CardDescription>Количество обработанных изображений за последние 7 дней</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={annotationsPerDay} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid hsl(var(--border))",
                    fontSize: "12px",
                  }}
                  formatter={(v) => [`${v}`, "Аннотаций"]}
                />
                <Bar
                  dataKey="count"
                  fill="hsl(var(--primary))"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Line chart: средний score */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Средний Consistency Score</CardTitle>
            <CardDescription>Динамика качества аннотаций за последние 7 дней</CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={scorePerDay} margin={{ top: 4, right: 4, left: -20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis
                  dataKey="day"
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={[0.5, 1]}
                  tick={{ fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "8px",
                    border: "1px solid hsl(var(--border))",
                    fontSize: "12px",
                  }}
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
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
