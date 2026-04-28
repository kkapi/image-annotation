import { useState } from "react"
import { ImageIcon, ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { cn } from "@/lib/utils"

interface MockAnnotation {
  id: number
  caption_ru: string
  tags: { name: string; score: number }[]
  consistency_score: number
  created_at: string
}

const MOCK_DATA: MockAnnotation[] = [
  {
    id: 1,
    caption_ru: "Городской пейзаж с высотными зданиями на фоне вечернего неба",
    tags: [
      { name: "город", score: 0.92 },
      { name: "здания", score: 0.88 },
      { name: "небо", score: 0.75 },
    ],
    consistency_score: 0.87,
    created_at: "2026-04-28T10:23:00Z",
  },
  {
    id: 2,
    caption_ru: "Рыжий кот лежит на подоконнике и смотрит в окно",
    tags: [
      { name: "кот", score: 0.97 },
      { name: "животное", score: 0.91 },
      { name: "окно", score: 0.62 },
    ],
    consistency_score: 0.91,
    created_at: "2026-04-27T15:41:00Z",
  },
  {
    id: 3,
    caption_ru: "Горный пейзаж с заснеженными вершинами и зелёным лесом",
    tags: [
      { name: "горы", score: 0.89 },
      { name: "снег", score: 0.83 },
      { name: "лес", score: 0.78 },
    ],
    consistency_score: 0.79,
    created_at: "2026-04-27T09:15:00Z",
  },
  {
    id: 4,
    caption_ru: "Тарелка с пастой болоньезе, украшенная свежим базиликом",
    tags: [
      { name: "еда", score: 0.95 },
      { name: "паста", score: 0.88 },
      { name: "базилик", score: 0.55 },
    ],
    consistency_score: 0.65,
    created_at: "2026-04-26T18:52:00Z",
  },
  {
    id: 5,
    caption_ru: "Группа людей работает за ноутбуками в современном офисе",
    tags: [
      { name: "люди", score: 0.93 },
      { name: "офис", score: 0.81 },
      { name: "ноутбук", score: 0.76 },
    ],
    consistency_score: 0.83,
    created_at: "2026-04-26T11:30:00Z",
  },
  {
    id: 6,
    caption_ru: "Пляж с белым песком и лазурным морем в солнечный день",
    tags: [
      { name: "пляж", score: 0.96 },
      { name: "море", score: 0.91 },
      { name: "песок", score: 0.84 },
    ],
    consistency_score: 0.88,
    created_at: "2026-04-25T14:20:00Z",
  },
  {
    id: 7,
    caption_ru: "Старинная церковь с золотыми куполами на закате",
    tags: [
      { name: "церковь", score: 0.94 },
      { name: "архитектура", score: 0.87 },
      { name: "закат", score: 0.43 },
    ],
    consistency_score: 0.42,
    created_at: "2026-04-25T08:05:00Z",
  },
]

const PAGE_SIZE = 5

function getScoreColor(score: number): string {
  if (score > 0.7) return "text-green-700"
  if (score > 0.4) return "text-yellow-700"
  return "text-red-600"
}

function getTagColor(score: number): string {
  if (score > 0.7) return "bg-green-100 text-green-800 border-green-200"
  if (score > 0.4) return "bg-yellow-100 text-yellow-800 border-yellow-200"
  return "bg-gray-100 text-gray-700 border-gray-200"
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const totalPages = Math.ceil(MOCK_DATA.length / PAGE_SIZE)
  const pageData = MOCK_DATA.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="font-heading text-2xl font-semibold">История аннотаций</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Все ранее загруженные изображения и результаты их обработки
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Последние аннотации</CardTitle>
          <CardDescription>Демонстрационные данные — история будет загружаться с сервера</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-14 pl-4">Фото</TableHead>
                <TableHead>Описание</TableHead>
                <TableHead className="w-56">Теги</TableHead>
                <TableHead className="w-20 text-right">Score</TableHead>
                <TableHead className="w-36">Дата</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pageData.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="pl-4">
                    <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
                      <ImageIcon className="size-5 text-muted-foreground" />
                    </div>
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <p className="line-clamp-2 whitespace-normal text-sm">
                      {item.caption_ru}
                    </p>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {item.tags.slice(0, 3).map((tag, idx) => (
                        <span
                          key={idx}
                          className={cn(
                            "inline-flex rounded-full border px-2 py-0.5 text-xs font-medium",
                            getTagColor(tag.score)
                          )}
                        >
                          {tag.name}
                        </span>
                      ))}
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    <span
                      className={cn(
                        "font-mono text-sm font-semibold",
                        getScoreColor(item.consistency_score)
                      )}
                    >
                      {item.consistency_score.toFixed(2)}
                    </span>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(item.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {/* Пагинация */}
          <div className="flex items-center justify-between border-t px-4 py-3">
            <p className="text-sm text-muted-foreground">
              Страница {page} из {totalPages} · {MOCK_DATA.length} записей
            </p>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                <ChevronLeftIcon className="size-4" />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                <ChevronRightIcon className="size-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
