import { useState, useCallback } from "react"
import { useDropzone } from "react-dropzone"
import {
  UploadCloudIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  CheckCircleIcon,
  ClockIcon,
  DatabaseIcon,
  TagIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { annotationApi } from "@/lib/api"
import type { AnnotationResponse, Tag } from "@/lib/api"
import { cn } from "@/lib/utils"

type AppState = "idle" | "loading" | "result" | "error"

function getTagColor(score: number): string {
  if (score > 0.7) return "bg-green-100 text-green-800 border-green-200"
  if (score > 0.4) return "bg-yellow-100 text-yellow-800 border-yellow-200"
  return "bg-gray-100 text-gray-700 border-gray-200"
}

function getScoreColor(score: number): string {
  if (score > 0.7) return "text-green-600"
  if (score > 0.4) return "text-yellow-600"
  return "text-red-500"
}

function getScoreLabel(score: number): string {
  if (score > 0.7) return "Высокая согласованность"
  if (score > 0.4) return "Средняя согласованность"
  return "Низкая согласованность"
}

function TagBadge({ tag }: { tag: Tag }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium",
        getTagColor(tag.score)
      )}
    >
      {tag.name}
      <span className="opacity-60">{(tag.score * 100).toFixed(0)}%</span>
    </span>
  )
}

export function AnnotatePage() {
  const [state, setState] = useState<AppState>("idle")
  const [result, setResult] = useState<AnnotationResponse | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    // Очищаем предыдущий URL
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }

    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setState("loading")
    setErrorMsg(null)

    try {
      const { data } = await annotationApi.annotate(file)
      setResult(data)
      setState("result")
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail ||
        "Ошибка при аннотировании изображения. Попробуйте ещё раз."
      setErrorMsg(message)
      setState("error")
    }
  }, [previewUrl])

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/jpeg": [".jpg", ".jpeg"],
      "image/png": [".png"],
      "image/webp": [".webp"],
    },
    maxSize: 20 * 1024 * 1024, // 20 МБ
    multiple: false,
    disabled: state === "loading",
  })

  const handleReset = () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl)
    }
    setPreviewUrl(null)
    setResult(null)
    setErrorMsg(null)
    setState("idle")
  }

  // Состояние: idle или error
  if (state === "idle" || state === "error") {
    return (
      <div className="flex h-full flex-col items-center justify-center p-8">
        <div className="w-full max-w-2xl">
          <div className="mb-6 text-center">
            <h1 className="font-heading text-2xl font-semibold">Аннотация изображений</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Загрузите изображение для получения описания и тегов на русском языке
            </p>
          </div>

          <div
            {...getRootProps()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-4 rounded-2xl border-2 border-dashed p-16 transition-colors",
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-border bg-background hover:border-primary/50 hover:bg-muted/30"
            )}
          >
            <input {...getInputProps()} />
            <div className="flex size-16 items-center justify-center rounded-full bg-muted">
              <UploadCloudIcon className="size-8 text-muted-foreground" />
            </div>
            <div className="text-center">
              <p className="text-base font-medium">
                {isDragActive ? "Отпустите файл здесь" : "Перетащите изображение или нажмите для выбора"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">JPEG, PNG, WEBP — до 20 МБ</p>
            </div>
            <Button variant="outline" size="sm" type="button">
              Выбрать файл
            </Button>
          </div>

          {state === "error" && errorMsg && (
            <div className="mt-4 rounded-lg bg-destructive/10 px-4 py-3 text-sm text-destructive">
              {errorMsg}
            </div>
          )}
        </div>
      </div>
    )
  }

  // Состояние: loading
  if (state === "loading") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4">
        <LoaderCircleIcon className="size-10 animate-spin text-muted-foreground" />
        <div className="text-center">
          <p className="font-medium">Анализируем изображение...</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Запускаем двухпотоковую обработку. Обычно занимает 5–15 секунд.
          </p>
        </div>
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Загруженное изображение"
            className="mt-4 max-h-48 max-w-xs rounded-lg object-cover opacity-60 ring-1 ring-border"
          />
        )}
      </div>
    )
  }

  // Состояние: result
  if (state === "result" && result) {
    return (
      <div className="p-6">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="font-heading text-xl font-semibold">Результат аннотации</h1>
          <Button variant="outline" size="sm" onClick={handleReset}>
            <RotateCcwIcon className="size-4" />
            Аннотировать ещё
          </Button>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Левая колонка: превью */}
          <div className="flex flex-col gap-4">
            {previewUrl && (
              <Card className="overflow-hidden p-0">
                <img
                  src={previewUrl}
                  alt="Аннотируемое изображение"
                  className="h-72 w-full object-cover lg:h-96"
                />
              </Card>
            )}

            {/* Мета-информация */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Информация о запросе</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex items-center gap-2 text-muted-foreground">
                  <ClockIcon className="size-4 shrink-0" />
                  <span>Время обработки:</span>
                  <span className="ml-auto font-medium text-foreground">
                    {result.inference_time_ms.toFixed(0)} мс
                  </span>
                </div>
                <Separator />
                <div className="flex items-center gap-2 text-muted-foreground">
                  <DatabaseIcon className="size-4 shrink-0" />
                  <span>RAG-контекст:</span>
                  <span className="ml-auto">
                    {result.rag_used ? (
                      <span className="inline-flex items-center gap-1 text-green-700">
                        <CheckCircleIcon className="size-3.5" /> Использован
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Не использован</span>
                    )}
                  </span>
                </div>
                <Separator />
                <div className="flex items-center gap-2 text-muted-foreground">
                  <TagIcon className="size-4 shrink-0" />
                  <span>Версия пайплайна:</span>
                  <span className="ml-auto font-mono text-xs text-foreground">
                    {result.pipeline_version}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Правая колонка: аннотация */}
          <div className="flex flex-col gap-4">
            {/* Описание */}
            <Card>
              <CardContent className="pt-4">
                <div className="flex gap-3">
                  <div className="w-1 shrink-0 rounded-full bg-primary" />
                  <div>
                    <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Текстовое описание
                    </p>
                    <p className="text-sm leading-relaxed">{result.caption_ru}</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Теги */}
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Теги ({result.tags.length})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {result.tags.map((tag, idx) => (
                    <TagBadge key={idx} tag={tag} />
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Consistency score */}
            <Card>
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Consistency Score
                    </p>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {getScoreLabel(result.consistency_score)}
                    </p>
                  </div>
                  <div className="text-right">
                    <span
                      className={cn(
                        "text-4xl font-bold tabular-nums",
                        getScoreColor(result.consistency_score)
                      )}
                    >
                      {result.consistency_score.toFixed(2)}
                    </span>
                    <p className="text-xs text-muted-foreground">из 1.00</p>
                  </div>
                </div>

                {/* Полоска */}
                <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full rounded-full transition-all",
                      result.consistency_score > 0.7
                        ? "bg-green-500"
                        : result.consistency_score > 0.4
                        ? "bg-yellow-500"
                        : "bg-red-500"
                    )}
                    style={{ width: `${result.consistency_score * 100}%` }}
                  />
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    )
  }

  return null
}
