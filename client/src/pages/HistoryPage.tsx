import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ImageIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2Icon,
  DownloadIcon,
} from "lucide-react"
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
import { Separator } from "@/components/ui/separator"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { cn } from "@/lib/utils"
import { historyApi, API_BASE_URL, type AnnotationResponse } from "@/lib/api"

const PAGE_SIZE = 10

function getScoreColor(score: number): string {
  if (score > 0.7) return "text-green-700"
  if (score > 0.4) return "text-yellow-700"
  return "text-red-600"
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

function ImageThumb({
  imageUrl,
  onClick,
}: {
  imageUrl: string | null
  onClick: () => void
}) {
  if (!imageUrl) {
    return (
      <div className="flex size-10 items-center justify-center rounded-lg bg-muted">
        <ImageIcon className="size-5 text-muted-foreground" />
      </div>
    )
  }
  return (
    <button
      onClick={onClick}
      className="group relative flex size-10 shrink-0 overflow-hidden rounded-lg border bg-muted focus:outline-none"
      title="Просмотреть изображение"
    >
      <img
        src={`${API_BASE_URL}${imageUrl}`}
        alt="Изображение"
        className="size-full object-cover transition-opacity group-hover:opacity-80"
      />
    </button>
  )
}

const CSV_EXAMPLE = `id,created_at,caption_ru,tags,consistency_score,inference_time_ms
1,"2025-05-17 14:23","Городской пейзаж с многоэтажными...","улица;здание;автомобиль",0.87,3421
2,"2025-05-17 15:01","Природный ландшафт с густым...","лес;дерево;небо;трава",0.91,2987
3,"2025-05-17 16:44","Портрет человека крупным...","лицо;человек;портрет",0.79,3105`

const JSON_EXAMPLE = `[
  {
    "id": 1,
    "created_at": "2025-05-17T14:23:11",
    "caption_ru": "Городской пейзаж с многоэтажными...",
    "tags": [
      { "name": "улица",      "score": 0.94 },
      { "name": "здание",     "score": 0.88 },
      { "name": "автомобиль", "score": 0.76 }
    ],
    "consistency_score": 0.87,
    "inference_time_ms": 3421,
    "rag_used": true,
    "pipeline_version": "2.0.0"
  }
]`

const CSV_FIELDS = [
  { name: "id",                 desc: "Уникальный идентификатор аннотации" },
  { name: "created_at",         desc: "Дата и время обработки" },
  { name: "caption_ru",         desc: "Текстовое описание на русском языке" },
  { name: "tags",               desc: "Теги через «;», без confidence-скоров" },
  { name: "consistency_score",  desc: "Метрика согласованности, 0–1" },
  { name: "inference_time_ms",  desc: "Время инференса в миллисекундах" },
]

const JSON_FIELDS = [
  { name: "tags[]",             desc: "Массив объектов: name + score для каждого тега" },
  { name: "rag_used",           desc: "Флаг использования RAG-контекста" },
  { name: "pipeline_version",   desc: "Версия пайплайна обработки" },
  { name: "image_url",          desc: "Относительный путь к сохранённому изображению" },
]

export function HistoryPage() {
  const [page, setPage] = useState(1)
  const [preview, setPreview] = useState<AnnotationResponse | null>(null)
  const [exporting, setExporting] = useState<"csv" | "json" | null>(null)
  const offset = (page - 1) * PAGE_SIZE

  const { data, isLoading, isError } = useQuery({
    queryKey: ["annotations", page],
    queryFn: () =>
      historyApi.list({ limit: PAGE_SIZE, offset }).then((r) => r.data),
  })

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1

  const handleExport = async (format: "csv" | "json") => {
    setExporting(format)
    try {
      await historyApi.export(format)
    } finally {
      setExporting(null)
    }
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-5xl">

        {/* Заголовок */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-semibold">История аннотаций</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Все ранее загруженные изображения и результаты их обработки
          </p>
        </div>

        {/* Таблица */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Последние аннотации</CardTitle>
            {data && (
              <CardDescription>Всего записей: {data.total}</CardDescription>
            )}
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            {isLoading && (
              <div className="flex items-center justify-center py-16">
                <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
              </div>
            )}

            {isError && (
              <div className="py-12 text-center text-sm text-destructive">
                Не удалось загрузить историю. Попробуйте обновить страницу.
              </div>
            )}

            {data && data.items.length === 0 && (
              <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm text-muted-foreground">
                <ImageIcon className="size-8 opacity-40" />
                <p>Нет аннотаций. Загрузите первое изображение.</p>
              </div>
            )}

            {data && data.items.length > 0 && (
              <>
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
                    {data.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="pl-4">
                          <ImageThumb
                            imageUrl={item.image_url}
                            onClick={() => setPreview(item)}
                          />
                        </TableCell>
                        <TableCell className="max-w-xs">
                          <p
                            className="line-clamp-2 cursor-pointer whitespace-normal text-sm hover:underline"
                            onClick={() => setPreview(item)}
                          >
                            {item.caption_ru}
                          </p>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {item.tags.slice(0, 3).map((tag, idx) => (
                              <span
                                key={idx}
                                className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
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

                <div className="flex items-center justify-between border-t px-4 py-3">
                  <p className="text-sm text-muted-foreground">
                    Страница {page} из {totalPages} · {data.total} записей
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
              </>
            )}
          </CardContent>
        </Card>

        <Separator className="my-8" />

        {/* Экспорт */}
        <div>
          <div className="mb-6">
            <h2 className="font-heading text-lg font-semibold">Экспорт данных</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Скачайте полную историю аннотаций в удобном формате — для анализа
              в Excel, обработки в pandas или интеграции с внешними системами
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

            {/* CSV */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-emerald-100 text-[11px] font-bold text-emerald-700">
                      CSV
                    </div>
                    <div>
                      <CardTitle className="text-sm">annotations_export.csv</CardTitle>
                      <CardDescription className="text-xs">
                        Excel, Google Sheets, pandas
                      </CardDescription>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => handleExport("csv")}
                    disabled={!!exporting}
                  >
                    {exporting === "csv"
                      ? <Loader2Icon className="size-3.5 animate-spin" />
                      : <DownloadIcon className="size-3.5" />}
                    Скачать
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <pre className="overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[11px] leading-relaxed text-foreground">
                  {CSV_EXAMPLE}
                </pre>
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Поля
                  </p>
                  <div className="space-y-1.5">
                    {CSV_FIELDS.map((f) => (
                      <div key={f.name} className="flex gap-2 text-xs">
                        <code className="w-36 shrink-0 font-mono text-primary">{f.name}</code>
                        <span className="text-muted-foreground">{f.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* JSON */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-blue-100 text-[11px] font-bold text-blue-700">
                      JSON
                    </div>
                    <div>
                      <CardTitle className="text-sm">annotations_export.json</CardTitle>
                      <CardDescription className="text-xs">
                        Полная структура с вложенными тегами
                      </CardDescription>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="shrink-0"
                    onClick={() => handleExport("json")}
                    disabled={!!exporting}
                  >
                    {exporting === "json"
                      ? <Loader2Icon className="size-3.5 animate-spin" />
                      : <DownloadIcon className="size-3.5" />}
                    Скачать
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <pre className="overflow-x-auto rounded-lg bg-muted px-4 py-3 font-mono text-[11px] leading-relaxed text-foreground">
                  {JSON_EXAMPLE}
                </pre>
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
                    Дополнительные поля (относительно CSV)
                  </p>
                  <div className="space-y-1.5">
                    {JSON_FIELDS.map((f) => (
                      <div key={f.name} className="flex gap-2 text-xs">
                        <code className="w-36 shrink-0 font-mono text-primary">{f.name}</code>
                        <span className="text-muted-foreground">{f.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>

          </div>
        </div>

      </div>

      {/* Модальное окно просмотра аннотации */}
      <Dialog open={!!preview} onOpenChange={() => setPreview(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Аннотация #{preview?.id}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="space-y-4">
              {preview.image_url ? (
                <div className="overflow-hidden rounded-lg border bg-muted">
                  <img
                    src={`${API_BASE_URL}${preview.image_url}`}
                    alt="Изображение"
                    className="max-h-72 w-full object-contain"
                  />
                  <div className="border-t px-3 py-1.5">
                    <a
                      href={`${API_BASE_URL}${preview.image_url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-muted-foreground underline hover:text-foreground"
                    >
                      Открыть оригинал
                    </a>
                  </div>
                </div>
              ) : (
                <div className="flex h-32 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <ImageIcon className="size-8 opacity-40" />
                </div>
              )}

              <div>
                <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Описание
                </p>
                <p className="text-sm">{preview.caption_ru}</p>
              </div>

              <div>
                <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Теги
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className="inline-flex rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary"
                    >
                      {tag.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 rounded-lg bg-muted/50 px-3 py-2.5 text-xs">
                <div>
                  <p className="text-muted-foreground">Score</p>
                  <p className={cn("font-mono font-semibold", getScoreColor(preview.consistency_score))}>
                    {preview.consistency_score.toFixed(3)}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Время</p>
                  <p className="font-medium">{(preview.inference_time_ms / 1000).toFixed(1)} с</p>
                </div>
                <div>
                  <p className="text-muted-foreground">RAG</p>
                  <p className="font-medium">{preview.rag_used ? "Да" : "Нет"}</p>
                </div>
              </div>

              <p className="text-right text-xs text-muted-foreground">
                {formatDate(preview.created_at)}
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
