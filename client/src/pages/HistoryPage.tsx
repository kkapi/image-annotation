import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import {
  ImageIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  Loader2Icon,
  DownloadIcon,
  XIcon,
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
    <div className="p-6">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">История аннотаций</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Все ранее загруженные изображения и результаты их обработки
          </p>
        </div>

        {/* Кнопки экспорта */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport("csv")}
            disabled={!!exporting}
          >
            {exporting === "csv" ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleExport("json")}
            disabled={!!exporting}
          >
            {exporting === "json" ? (
              <Loader2Icon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            JSON
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Последние аннотации</CardTitle>
          {data && (
            <CardDescription>Всего записей: {data.total}</CardDescription>
          )}
        </CardHeader>
        <CardContent className="p-0">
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

      {/* Модальное окно просмотра аннотации */}
      <Dialog open={!!preview} onOpenChange={() => setPreview(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Аннотация #{preview?.id}</DialogTitle>
          </DialogHeader>
          {preview && (
            <div className="space-y-4">
              {/* Изображение */}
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
                      className="text-xs text-muted-foreground hover:text-foreground underline"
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

              {/* Описание */}
              <div>
                <p className="mb-1 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Описание
                </p>
                <p className="text-sm">{preview.caption_ru}</p>
              </div>

              {/* Теги */}
              <div>
                <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  Теги
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {preview.tags.map((tag, idx) => (
                    <span
                      key={idx}
                      className={cn(
                        "inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium",
                        getTagColor(tag.score)
                      )}
                    >
                      {tag.name}
                      <span className="ml-1 opacity-60">{tag.score.toFixed(2)}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Метрики */}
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
