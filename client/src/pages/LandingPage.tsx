import { Link } from "react-router-dom"
import {
  ImageIcon,
  TagIcon,
  ZapIcon,
  ShieldCheckIcon,
  UploadCloudIcon,
  BrainIcon,
  FileTextIcon,
  ArrowRightIcon,
  LayoutDashboardIcon,
} from "lucide-react"
import { Card, CardContent } from "@/components/ui/card"
import { Separator } from "@/components/ui/separator"
import { buttonVariants } from "@/components/ui/button"
import { useAuthStore } from "@/store/auth"
import { cn } from "@/lib/utils"

const steps = [
  {
    icon: UploadCloudIcon,
    title: "Загрузите изображение",
    description:
      "Перетащите фото в JPEG, PNG или WEBP-формате. Поддерживаются файлы до 20 МБ.",
  },
  {
    icon: BrainIcon,
    title: "Двухпотоковая обработка",
    description:
      "Система параллельно генерирует теги через RAM++ + ru-CLIP и описание через Qwen2.5-VL, затем выполняет кросс-модальное согласование.",
  },
  {
    icon: FileTextIcon,
    title: "Получите аннотацию",
    description:
      "На выходе — описание на русском, семантические теги с confidence-скорами и показатель согласованности (consistency score).",
  },
]

const features = [
  {
    icon: TagIcon,
    title: "Семантические теги",
    description:
      "Теги на русском языке с оценками достоверности. Генерируются через RAM++ и уточняются ru-CLIP.",
  },
  {
    icon: FileTextIcon,
    title: "Русскоязычные описания",
    description:
      "Qwen2.5-VL формирует связный текст из 1–2 предложений с учётом контекста из RAG-индекса.",
  },
  {
    icon: ZapIcon,
    title: "Consistency Score",
    description:
      "Количественная метрика качества аннотации без участия эксперта на основе мультиязычного CLIP.",
  },
  {
    icon: ShieldCheckIcon,
    title: "Без внешних API",
    description:
      "Все модели работают локально. Данные не покидают ваш сервер — никаких зависимостей от OpenAI и аналогов.",
  },
]

export function LandingPage() {
  const { accessToken } = useAuthStore()
  const isLoggedIn = !!accessToken

  return (
    <div className="min-h-screen bg-background">
      {/* Навигация */}
      <header className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex size-7 items-center justify-center rounded bg-primary">
              <ImageIcon className="size-4 text-primary-foreground" />
            </div>
            <span className="font-heading font-semibold tracking-tight">ImageAnnotator</span>
          </div>

          <div className="flex items-center gap-2">
            {isLoggedIn ? (
              <Link
                to="/annotate"
                className={cn(buttonVariants({ size: "sm" }), "cursor-pointer")}
              >
                <LayoutDashboardIcon className="size-3.5" />
                Открыть приложение
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "cursor-pointer")}
                >
                  Войти
                </Link>
                <Link
                  to="/register"
                  className={cn(buttonVariants({ size: "sm" }), "cursor-pointer")}
                >
                  Зарегистрироваться
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="mx-auto max-w-5xl px-4 py-16 text-center sm:px-6 sm:py-24">
        <div className="mb-6 inline-flex items-center gap-1.5 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-medium text-primary">
          <ZapIcon className="size-3" />
          Работает локально — без внешних API
        </div>
        <h1 className="font-heading text-3xl font-bold leading-tight sm:text-5xl">
          Семантическая аннотация
          <br className="hidden sm:block" />
          <span className="sm:hidden"> </span>изображений на&nbsp;русском
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base text-muted-foreground leading-relaxed">
          Загрузите изображение — получите текстовое описание, теги с confidence-скорами
          и метрику качества. Всё работает локально, без облачных зависимостей.
        </p>

        <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
          {isLoggedIn ? (
            <Link
              to="/annotate"
              className={cn(buttonVariants({ size: "lg" }), "cursor-pointer")}
            >
              Перейти к аннотации
              <ArrowRightIcon className="size-4" />
            </Link>
          ) : (
            <>
              <Link
                to="/annotate"
                className={cn(buttonVariants({ size: "lg" }), "cursor-pointer")}
              >
                Попробовать
                <ArrowRightIcon className="size-4" />
              </Link>
              <Link
                to="/register"
                className={cn(buttonVariants({ variant: "outline", size: "lg" }), "cursor-pointer")}
              >
                Зарегистрироваться
              </Link>
            </>
          )}
        </div>
      </section>

      <Separator />

      {/* Как это работает */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-10 text-center">
          <h2 className="font-heading text-2xl font-semibold">Как это работает</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Три шага от загрузки до готовой аннотации
          </p>
        </div>
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
          {steps.map((step, idx) => (
            <div key={step.title} className="flex flex-col items-center gap-4 text-center">
              <div className="relative flex size-14 items-center justify-center rounded-full bg-primary/10">
                <step.icon className="size-6 text-primary" />
                <span className="absolute -right-1 -top-1 flex size-5 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {idx + 1}
                </span>
              </div>
              <div>
                <h3 className="font-heading font-semibold">{step.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                  {step.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <Separator />

      {/* Возможности */}
      <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-10 text-center">
          <h2 className="font-heading text-2xl font-semibold">Возможности</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Что делает систему эффективной
          </p>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {features.map((feature) => (
            <Card key={feature.title}>
              <CardContent className="pt-4">
                <div className="flex gap-4">
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted">
                    <feature.icon className="size-5 text-muted-foreground" />
                  </div>
                  <div>
                    <h3 className="font-heading font-semibold">{feature.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground leading-relaxed">
                      {feature.description}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8">
        <div className="mx-auto max-w-5xl px-6">
          <div className="flex flex-col items-center gap-2 text-center text-sm text-muted-foreground">
            <div className="flex items-center gap-1.5">
              <ImageIcon className="size-4" />
              <span className="font-heading font-medium text-foreground">ImageAnnotator</span>
            </div>
            <p>Магистерская ВКР — автоматизированная семантическая аннотация изображений</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
