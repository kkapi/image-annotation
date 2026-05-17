import { useState, useCallback, Fragment } from "react"
import { Link } from "react-router-dom"
import { useQueryClient } from "@tanstack/react-query"
import { useDropzone } from "react-dropzone"
import {
  UploadCloudIcon,
  LoaderCircleIcon,
  RotateCcwIcon,
  CheckCircleIcon,
  ClockIcon,
  DatabaseIcon,
  TagIcon,
  FileTextIcon,
  ActivityIcon,
  ShieldCheckIcon,
  ZapIcon,
  ChevronRightIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { annotationApi } from "@/lib/api"
import type { AnnotationResponse, Tag } from "@/lib/api"
import { cn } from "@/lib/utils"

type AppState = "idle" | "loading" | "result" | "error"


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
  const scoreColor =
    tag.score > 0.5 ? "text-green-700" : tag.score > 0.35 ? "text-yellow-700" : "text-red-600"
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/10 px-2.5 py-0.5 text-xs font-medium text-primary">
      <span>{tag.name}</span>
      <span className="text-muted-foreground">({tag.name_en})</span>
      <span className={`tabular-nums font-mono ${scoreColor}`}>{tag.score.toFixed(3)}</span>
      <span className="rounded bg-muted px-1 text-[10px] text-muted-foreground">{tag.source}</span>
    </span>
  )
}

const outputCards = [
  {
    icon: FileTextIcon,
    title: "Описание",
    description: "1–2 предложения на русском, сгенерированные Qwen2.5-VL с RAG-контекстом",
  },
  {
    icon: TagIcon,
    title: "Семантические теги",
    description: "Метки с confidence-скорами через RAM++ и ru-CLIP, после кросс-модальной фильтрации",
  },
  {
    icon: ActivityIcon,
    title: "Consistency Score",
    description: "Количественная метрика согласованности аннотации в диапазоне 0–1",
  },
]

const pipelineSteps = [
  {
    icon: TagIcon,
    num: "01",
    title: "Генерация тегов",
    model: "RAM++ + ru-CLIP",
    description:
      "Англоязычные теги от RAM++ переводятся в русский через словарь CLIP-эмбеддингов и отфильтровываются по порогу",
  },
  {
    icon: FileTextIcon,
    num: "02",
    title: "Генерация описания",
    model: "Qwen2.5-VL + RAG",
    description:
      "Мультимодальная языковая модель создаёт текст с учётом few-shot контекста из ChromaDB-индекса",
  },
  {
    icon: CheckCircleIcon,
    num: "03",
    title: "Согласование",
    model: "mCLIP + Consistency Score",
    description:
      "Теги и описание сверяются через мультиязычный CLIP, противоречия отсеиваются, вычисляется итоговый score",
  },
]

const techSpecs = [
  { icon: ZapIcon,         value: "5–15 с",   label: "Время обработки" },
  { icon: ShieldCheckIcon, value: "Локально", label: "Без внешних API" },
  { icon: ActivityIcon,    value: "0 – 1",    label: "Consistency Score" },
  { icon: DatabaseIcon,    value: "ChromaDB", label: "Векторный RAG-индекс" },
]

export function AnnotatePage() {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AppState>("idle")
  const [result, setResult] = useState<AnnotationResponse | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0]
    if (!file) return

    if (previewUrl) URL.revokeObjectURL(previewUrl)

    const url = URL.createObjectURL(file)
    setPreviewUrl(url)
    setState("loading")
    setErrorMsg(null)

    try {
      const { data } = await annotationApi.annotate(file)
      setResult(data)
      setState("result")
      queryClient.invalidateQueries({ queryKey: ["annotations"] })
      queryClient.invalidateQueries({ queryKey: ["usage"] })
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
    maxSize: 20 * 1024 * 1024,
    multiple: false,
    disabled: state === "loading",
  })

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setPreviewUrl(null)
    setResult(null)
    setErrorMsg(null)
    setState("idle")
  }

  // Состояние: idle или error
  if (state === "idle" || state === "error") {
    return (
      <div className="p-4 sm:p-6">
        <div className="mx-auto max-w-5xl">

          {/* Заголовок */}
          <div className="mb-6 text-center">
            <h1 className="font-heading text-2xl font-semibold">Аннотация изображений</h1>
            <p className="mt-1.5 text-sm text-muted-foreground">
              Загрузите изображение — система автоматически создаст описание,
              теги и оценит качество аннотации
            </p>
          </div>

          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={cn(
              "flex cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-10 sm:p-14 transition-colors",
              isDragActive
                ? "border-primary bg-primary/5"
                : "border-border bg-background hover:border-primary/40 hover:bg-muted/30"
            )}
          >
            <input {...getInputProps()} />
            <div className={cn(
              "flex size-16 items-center justify-center rounded-full transition-colors",
              isDragActive ? "bg-primary/10" : "bg-muted"
            )}>
              <UploadCloudIcon className={cn(
                "size-8 transition-colors",
                isDragActive ? "text-primary" : "text-muted-foreground"
              )} />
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

          {/* Что вы получите */}
          <div className="mt-8">
            <p className="mb-4 text-center text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Результат включает
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {outputCards.map((card) => (
                <div key={card.title} className="flex gap-3 rounded-lg border bg-background p-4">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10">
                    <card.icon className="size-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-sm font-medium">{card.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      {card.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <Separator className="my-8" />

          {/* Пайплайн */}
          <div>
            <div className="mb-6 text-center">
              <h2 className="font-heading text-lg font-semibold">Двухпотоковый пайплайн</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Каждый этап обработки выполняется специализированной моделью
              </p>
            </div>

            <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-start">
              {pipelineSteps.map((step, idx) => (
                <Fragment key={step.title}>
                  <div className="flex flex-1 gap-3 rounded-lg border bg-background p-4">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-primary/10">
                      <step.icon className="size-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-bold tabular-nums text-muted-foreground">{step.num}</span>
                        <p className="text-sm font-semibold">{step.title}</p>
                      </div>
                      <p className="mt-0.5 text-[11px] font-medium text-primary">{step.model}</p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {step.description}
                      </p>
                    </div>
                  </div>
                  {idx < pipelineSteps.length - 1 && (
                    <div className="flex items-center justify-center py-0.5 sm:pt-5">
                      <ChevronRightIcon className="size-4 rotate-90 text-muted-foreground sm:rotate-0" />
                    </div>
                  )}
                </Fragment>
              ))}
            </div>
          </div>

          <Separator className="my-8" />

          {/* Технические характеристики */}
          <div>
            <p className="mb-4 text-center text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Технические характеристики
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {techSpecs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex flex-col items-center gap-2 rounded-lg border bg-background px-3 py-5 text-center"
                >
                  <div className="flex size-9 items-center justify-center rounded-full bg-primary/10">
                    <spec.icon className="size-4 text-primary" />
                  </div>
                  <p className="font-heading text-lg font-bold leading-none">{spec.value}</p>
                  <p className="text-xs text-muted-foreground">{spec.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Сноска */}
          <div className="mt-8 mb-2 flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-3.5 shrink-0" />
            <span>Обработка занимает 5–15 секунд. Данные не покидают сервер.</span>
          </div>

        </div>
      </div>
    )
  }

  // Состояние: loading
  if (state === "loading") {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-5 p-4">
        <div className="flex size-16 items-center justify-center rounded-full bg-primary/10">
          <LoaderCircleIcon className="size-8 animate-spin text-primary" />
        </div>
        <div className="text-center">
          <p className="font-semibold">Анализируем изображение...</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Запускаем двухпотоковую обработку. Обычно занимает 5–15 секунд.
          </p>
        </div>
        {previewUrl && (
          <img
            src={previewUrl}
            alt="Загруженное изображение"
            className="mt-2 max-h-48 max-w-xs rounded-lg object-cover opacity-50 ring-1 ring-border"
          />
        )}
      </div>
    )
  }

  // Состояние: result
  if (state === "result" && result) {
    return (
      <div className="p-4 sm:p-6">
        <div className="mx-auto max-w-5xl">
          <div className="mb-4">
            <h1 className="font-heading text-xl font-semibold">Результат аннотации</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Двухпотоковая обработка завершена — ниже описание, теги и оценка согласованности
            </p>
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
                <CardContent>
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
                <CardHeader className="pb-3">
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
                <CardContent>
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
                        {result.consistency_score.toFixed(3)}
                      </span>
                      <p className="text-xs text-muted-foreground">из 1.000</p>
                    </div>
                  </div>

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

                  <div className="mt-4 rounded-md bg-muted/50 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
                    <p className="mb-1 font-medium text-foreground">Как считается</p>
                    <p>
                      Метрика оценивает внутреннюю согласованность аннотации без участия эксперта —
                      насколько описание соответствует изображению, а теги соответствуют описанию.
                    </p>
                    <p className="mt-1.5">
                      Сходство вычисляется через мультиязычный CLIP. Значения выше 0.7 означают
                      высокую согласованность; ниже 0.4 — возможное расхождение между текстом и изображением.
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Кнопки */}
          <div className="mt-6 flex flex-col items-end gap-3 sm:flex-row sm:justify-end">
            <Button variant="outline" size="lg" asChild>
              <Link to="/history" className="gap-2 inline-flex items-center">
                <ClockIcon className="size-4" />
                Посмотреть историю
              </Link>
            </Button>
            <Button onClick={handleReset} size="lg" className="gap-2">
              <RotateCcwIcon className="size-4" />
              Аннотировать ещё одно изображение
            </Button>
          </div>
        </div>
      </div>
    )
  }

  return null
}
