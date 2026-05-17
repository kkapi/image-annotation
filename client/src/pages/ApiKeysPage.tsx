import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {
  PlusIcon,
  CopyIcon,
  TrashIcon,
  KeyIcon,
  Loader2Icon,
  ShieldAlertIcon,
  ZapIcon,
  CheckIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Separator } from "@/components/ui/separator"
import { keysApi, type ApiKeyResponse } from "@/lib/api"
import { cn } from "@/lib/utils"

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

type CodeTab = "curl" | "python" | "javascript"

const CODE_EXAMPLES: Record<CodeTab, string> = {
  curl: `curl -X POST http://localhost:8000/api/v1/annotate \\
  -H "Authorization: Bearer ak_..." \\
  -F "file=@image.jpg"`,

  python: `import requests

response = requests.post(
    "http://localhost:8000/api/v1/annotate",
    headers={"Authorization": "Bearer ak_..."},
    files={"file": open("image.jpg", "rb")},
)

data = response.json()
print(data["caption_ru"])          # описание на русском
print(data["tags"])                # теги с confidence-скорами
print(data["consistency_score"])  # метрика качества 0–1`,

  javascript: `const formData = new FormData()
formData.append("file", imageFile) // File из <input type="file">

const response = await fetch("http://localhost:8000/api/v1/annotate", {
  method: "POST",
  headers: { "Authorization": "Bearer ak_..." },
  body: formData,
})

const data = await response.json()
console.log(data.caption_ru)         // описание на русском
console.log(data.tags)               // [{ name, score }, ...]
console.log(data.consistency_score)  // 0.87`,
}

const SECURITY_TIPS = [
  "Не коммитьте ключи в репозиторий — используйте переменные окружения (.env)",
  "Создавайте отдельный ключ для каждого приложения или среды (dev/prod)",
  "Периодически ротируйте ключи и удаляйте неиспользуемые",
  "Ключ отображается только при создании — сохраните его сразу",
]

const TIERS = [
  {
    name: "Free",
    limit: "100 запросов / сутки",
    color: "bg-gray-100 text-gray-700",
    features: ["Доступ к /annotate", "История аннотаций", "Экспорт CSV и JSON"],
  },
  {
    name: "Pro",
    limit: "10 000 запросов / сутки",
    color: "bg-primary/10 text-primary",
    features: ["Всё из Free", "Приоритетная обработка", "Расширенная статистика"],
  },
]

export function ApiKeysPage() {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState<number | null>(null)
  const [copiedKey, setCopiedKey] = useState(false)
  const [newKeyName, setNewKeyName] = useState("")
  const [activeTab, setActiveTab] = useState<CodeTab>("curl")
  const [createdKey, setCreatedKey] = useState<ApiKeyResponse | null>(null)

  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => keysApi.list().then((r) => r.data),
  })

  const createMutation = useMutation({
    mutationFn: (name: string) => keysApi.create(name).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] })
      setNewKeyName("")
      setCreatedKey(data)
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: number) => keysApi.delete(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["api-keys"] }),
  })

  const handleCopyPrefix = (id: number, prefix: string) => {
    navigator.clipboard.writeText(prefix).catch(() => {})
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleCopyFullKey = (key: string) => {
    navigator.clipboard.writeText(key).catch(() => {})
    setCopiedKey(true)
    setTimeout(() => setCopiedKey(false), 2000)
  }

  const handleCreate = () => {
    if (newKeyName.trim()) createMutation.mutate(newKeyName.trim())
  }

  return (
    <div className="p-4 sm:p-6">
      <div className="mx-auto max-w-5xl">

        {/* Заголовок */}
        <div className="mb-6">
          <h1 className="font-heading text-2xl font-semibold">API-ключи</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Создавайте и управляйте ключами для доступа к REST API
          </p>
        </div>

        {/* Таблица ключей */}
        <Card className="mb-0">
          <CardHeader>
            <CardTitle className="text-base">Ваши ключи</CardTitle>
            <CardDescription>
              {keys.length > 0
                ? `${keys.length} ${keys.length === 1 ? "ключ" : keys.length < 5 ? "ключа" : "ключей"}`
                : "Ключей ещё нет"}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2Icon className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <>
                {keys.length > 0 && (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="pl-4">Название</TableHead>
                          <TableHead>Ключ</TableHead>
                          <TableHead className="w-28">Создан</TableHead>
                          <TableHead className="w-32">Последнее использование</TableHead>
                          <TableHead className="w-12" />
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {keys.map((key) => (
                          <TableRow key={key.id}>
                            <TableCell className="pl-4 font-medium">{key.name}</TableCell>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <KeyIcon className="size-3.5 shrink-0 text-muted-foreground" />
                                <code className="font-mono text-sm text-muted-foreground">
                                  {key.key_prefix}••••••••
                                </code>
                                <button
                                  onClick={() => handleCopyPrefix(key.id, key.key_prefix)}
                                  className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
                                  title="Скопировать префикс"
                                >
                                  <CopyIcon className="size-3.5" />
                                </button>
                                {copied === key.id && (
                                  <span className="text-xs text-green-600">Скопировано</span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {formatDate(key.created_at)}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {key.last_used_at ? formatDate(key.last_used_at) : "—"}
                            </TableCell>
                            <TableCell className="pr-3">
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                onClick={() => deleteMutation.mutate(key.id)}
                                disabled={deleteMutation.isPending}
                                className="text-muted-foreground hover:text-destructive"
                              >
                                <TrashIcon className="size-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {keys.length === 0 && (
                  <div className="flex flex-col items-center gap-2 py-10 text-sm text-muted-foreground">
                    <KeyIcon className="size-7 opacity-30" />
                    <p>Нет ключей. Создайте первый ниже.</p>
                  </div>
                )}

                {/* Инлайн-форма создания */}
                <div className={cn("border-t px-4 py-3", keys.length === 0 && "border-t")}>
                  <div className="flex items-center gap-2">
                    <Input
                      placeholder="Название ключа — например: Production или My App"
                      value={newKeyName}
                      onChange={(e) => setNewKeyName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleCreate()}
                      className="h-8 text-sm"
                    />
                    <Button
                      size="sm"
                      onClick={handleCreate}
                      disabled={!newKeyName.trim() || createMutation.isPending}
                      className="shrink-0"
                    >
                      {createMutation.isPending
                        ? <Loader2Icon className="size-3.5 animate-spin" />
                        : <PlusIcon className="size-3.5" />}
                      Создать
                    </Button>
                  </div>
                  {createMutation.isError && (
                    <p className="mt-1.5 text-xs text-destructive">Не удалось создать ключ</p>
                  )}
                </div>
              </>
            )}
          </CardContent>
        </Card>

        <Separator className="my-8" />

        {/* Примеры запросов */}
        <div>
          <div className="mb-5">
            <h2 className="font-heading text-lg font-semibold">Примеры запросов</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Передавайте ключ в заголовке <code className="rounded bg-muted px-1 py-0.5 font-mono text-xs">Authorization: Bearer ak_...</code> при каждом запросе
            </p>
          </div>

          <Card>
            <CardContent className="p-0">
              {/* Таб-переключатель */}
              <div className="flex gap-0 border-b">
                {(["curl", "python", "javascript"] as const).map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={cn(
                      "cursor-pointer border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
                      activeTab === tab
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {tab === "curl" ? "cURL" : tab === "python" ? "Python" : "JavaScript"}
                  </button>
                ))}
              </div>

              <pre className="overflow-x-auto px-5 py-4 font-mono text-[12.5px] leading-relaxed text-foreground">
                {CODE_EXAMPLES[activeTab]}
              </pre>
            </CardContent>
          </Card>

          {/* Структура ответа */}
          <div className="mt-4 rounded-lg border bg-muted/30 px-4 py-3 text-sm">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
              Структура ответа
            </p>
            <div className="grid grid-cols-1 gap-x-8 gap-y-1 sm:grid-cols-2">
              {[
                ["caption_ru",         "string",  "Описание на русском языке"],
                ["tags",               "Tag[]",   "Массив { name, score }"],
                ["consistency_score",  "float",   "Метрика качества, 0–1"],
                ["inference_time_ms",  "int",     "Время обработки, мс"],
                ["rag_used",           "boolean", "Использовался ли RAG-контекст"],
                ["pipeline_version",   "string",  "Версия пайплайна"],
              ].map(([field, type, desc]) => (
                <div key={field} className="flex items-baseline gap-2 py-0.5 text-xs">
                  <code className="w-36 shrink-0 font-mono text-primary">{field}</code>
                  <span className="w-16 shrink-0 text-muted-foreground">{type}</span>
                  <span className="text-muted-foreground">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <Separator className="my-8" />

        {/* Тарифы и безопасность */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

          {/* Тарифы */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-md bg-primary/10">
                  <ZapIcon className="size-4 text-primary" />
                </div>
                <div>
                  <CardTitle className="text-sm">Тарифы и лимиты</CardTitle>
                  <CardDescription className="text-xs">Количество запросов в сутки</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {TIERS.map((tier) => (
                <div key={tier.name} className="rounded-lg border bg-background p-3">
                  <div className="flex items-center justify-between">
                    <span className={cn("rounded-md px-2 py-0.5 text-xs font-semibold", tier.color)}>
                      {tier.name}
                    </span>
                    <span className="text-sm font-medium">{tier.limit}</span>
                  </div>
                  <ul className="mt-2 space-y-1">
                    {tier.features.map((f) => (
                      <li key={f} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <CheckIcon className="size-3 shrink-0 text-primary" />
                        {f}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </CardContent>
          </Card>

          {/* Безопасность */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center gap-2">
                <div className="flex size-8 items-center justify-center rounded-md bg-amber-100">
                  <ShieldAlertIcon className="size-4 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-sm">Безопасность</CardTitle>
                  <CardDescription className="text-xs">Рекомендации по работе с ключами</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                {SECURITY_TIPS.map((tip, idx) => (
                  <li key={idx} className="flex gap-3 text-sm text-muted-foreground">
                    <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-[10px] font-bold text-foreground">
                      {idx + 1}
                    </span>
                    {tip}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

        </div>

      </div>

      {/* Диалог: показываем полный ключ один раз */}
      <Dialog open={!!createdKey} onOpenChange={() => setCreatedKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ключ создан — сохраните его сейчас</DialogTitle>
            <DialogDescription>
              После закрытия этого окна полное значение ключа больше не будет доступно.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2 rounded-lg border bg-muted px-3 py-2.5">
              <code className="flex-1 break-all font-mono text-xs">{createdKey?.key}</code>
              <button
                onClick={() => createdKey?.key && handleCopyFullKey(createdKey.key)}
                className="cursor-pointer shrink-0 text-muted-foreground transition-colors hover:text-foreground"
                title="Скопировать"
              >
                <CopyIcon className="size-4" />
              </button>
            </div>
            {copiedKey && (
              <p className="text-xs text-green-600">Скопировано в буфер обмена</p>
            )}
            <Button className="w-full" onClick={() => setCreatedKey(null)}>
              Понятно, я сохранил ключ
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
