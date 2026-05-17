import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { PlusIcon, CopyIcon, TrashIcon, KeyIcon, Loader2Icon } from "lucide-react"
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
import { keysApi, type ApiKeyResponse } from "@/lib/api"

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export function ApiKeysPage() {
  const queryClient = useQueryClient()
  const [copied, setCopied] = useState<number | null>(null)
  const [copiedKey, setCopiedKey] = useState(false)

  // Диалог создания ключа
  const [createOpen, setCreateOpen] = useState(false)
  const [newKeyName, setNewKeyName] = useState("")

  // Диалог с результатом — показываем ключ один раз
  const [createdKey, setCreatedKey] = useState<ApiKeyResponse | null>(null)

  const { data: keys = [], isLoading } = useQuery({
    queryKey: ["api-keys"],
    queryFn: () => keysApi.list().then((r) => r.data),
  })

  const createMutation = useMutation({
    mutationFn: (name: string) => keysApi.create(name).then((r) => r.data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["api-keys"] })
      setCreateOpen(false)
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

  return (
    <div className="p-6">
      <div className="mb-6 flex items-start justify-between">
        <div>
          <h1 className="font-heading text-2xl font-semibold">API-ключи</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Управляйте ключами для доступа к REST API
          </p>
        </div>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <PlusIcon className="size-4" />
          Создать ключ
        </Button>
      </div>

      {/* Таблица ключей */}
      <Card className="mb-6">
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2Icon className="size-6 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-4">Название</TableHead>
                  <TableHead>Ключ</TableHead>
                  <TableHead className="w-28">Создан</TableHead>
                  <TableHead className="w-28">Последнее использование</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {keys.map((key) => (
                  <TableRow key={key.id}>
                    <TableCell className="pl-4 font-medium">{key.name}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <KeyIcon className="size-4 text-muted-foreground" />
                        <code className="font-mono text-sm text-muted-foreground">
                          {key.key_prefix}••••••••
                        </code>
                        <button
                          onClick={() => handleCopyPrefix(key.id, key.key_prefix)}
                          className="text-muted-foreground hover:text-foreground transition-colors"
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
                    <TableCell>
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
          )}
          {!isLoading && keys.length === 0 && (
            <div className="py-12 text-center text-sm text-muted-foreground">
              Нет API-ключей. Создайте первый ключ для начала работы.
            </div>
          )}
        </CardContent>
      </Card>

      {/* Пример использования */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Пример использования</CardTitle>
          <CardDescription>
            Передавайте ключ в заголовке Authorization при каждом запросе
          </CardDescription>
        </CardHeader>
        <CardContent>
          <pre className="overflow-x-auto rounded-lg bg-muted px-4 py-3 text-xs leading-relaxed text-foreground">
{`curl -X POST http://localhost:8000/api/v1/annotate \\
  -H "Authorization: Bearer ak_..." \\
  -F "file=@image.jpg"`}
          </pre>
          <div className="mt-4 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Лимиты запросов</p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs">
              <li>Free: 100 запросов в сутки</li>
              <li>Pro: 10 000 запросов в сутки</li>
            </ul>
          </div>
        </CardContent>
      </Card>

      {/* Диалог создания ключа */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Создать API-ключ</DialogTitle>
            <DialogDescription>
              Задайте название, чтобы различать ключи
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <Input
              placeholder="Название ключа (например: Production)"
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newKeyName.trim()) {
                  createMutation.mutate(newKeyName.trim())
                }
              }}
            />
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setCreateOpen(false)}>
                Отмена
              </Button>
              <Button
                onClick={() => createMutation.mutate(newKeyName.trim())}
                disabled={!newKeyName.trim() || createMutation.isPending}
              >
                {createMutation.isPending && (
                  <Loader2Icon className="mr-2 size-4 animate-spin" />
                )}
                Создать
              </Button>
            </div>
            {createMutation.isError && (
              <p className="text-sm text-destructive">Не удалось создать ключ</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Диалог с созданным ключом — показываем один раз */}
      <Dialog open={!!createdKey} onOpenChange={() => setCreatedKey(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ключ создан — сохраните его сейчас</DialogTitle>
            <DialogDescription>
              После закрытия этого окна полное значение ключа больше не будет доступно.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 pt-2">
            <div className="flex items-center gap-2 rounded-lg border bg-muted px-3 py-2">
              <code className="flex-1 break-all font-mono text-xs">
                {createdKey?.key}
              </code>
              <button
                onClick={() => createdKey?.key && handleCopyFullKey(createdKey.key)}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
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
