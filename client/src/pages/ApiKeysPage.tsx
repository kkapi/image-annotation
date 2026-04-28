import { useState } from "react"
import { PlusIcon, CopyIcon, TrashIcon, KeyIcon } from "lucide-react"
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
import { Badge } from "@/components/ui/badge"

interface ApiKey {
  id: number
  name: string
  prefix: string
  tier: "free" | "pro"
  created_at: string
  last_used: string | null
}

const MOCK_KEYS: ApiKey[] = [
  {
    id: 1,
    name: "Основной ключ",
    prefix: "ak_prod_xk7Q",
    tier: "pro",
    created_at: "2026-04-20T10:00:00Z",
    last_used: "2026-04-28T09:15:00Z",
  },
  {
    id: 2,
    name: "Тестовый",
    prefix: "ak_test_mN2P",
    tier: "free",
    created_at: "2026-04-25T14:30:00Z",
    last_used: null,
  },
  {
    id: 3,
    name: "CI/CD",
    prefix: "ak_ci_vR9W",
    tier: "free",
    created_at: "2026-04-27T08:00:00Z",
    last_used: "2026-04-27T22:43:00Z",
  },
]

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString("ru-RU", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  })
}

export function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKey[]>(MOCK_KEYS)
  const [copied, setCopied] = useState<number | null>(null)

  const handleCopy = (id: number, prefix: string) => {
    navigator.clipboard.writeText(`${prefix}...`).catch(() => {})
    setCopied(id)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleDelete = (id: number) => {
    setKeys((prev) => prev.filter((k) => k.id !== id))
  }

  const handleCreate = () => {
    const newKey: ApiKey = {
      id: Date.now(),
      name: `Ключ ${keys.length + 1}`,
      prefix: `ak_new_${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      tier: "free",
      created_at: new Date().toISOString(),
      last_used: null,
    }
    setKeys((prev) => [newKey, ...prev])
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
        <Button size="sm" onClick={handleCreate}>
          <PlusIcon className="size-4" />
          Создать ключ
        </Button>
      </div>

      {/* Таблица ключей */}
      <Card className="mb-6">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="pl-4">Название</TableHead>
                <TableHead>Ключ</TableHead>
                <TableHead className="w-20">Тариф</TableHead>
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
                        {key.prefix}••••••••
                      </code>
                      <button
                        onClick={() => handleCopy(key.id, key.prefix)}
                        className="text-muted-foreground hover:text-foreground transition-colors"
                        title="Скопировать"
                      >
                        <CopyIcon className="size-3.5" />
                      </button>
                      {copied === key.id && (
                        <span className="text-xs text-green-600">Скопировано</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant={key.tier === "pro" ? "default" : "secondary"}>
                      {key.tier === "pro" ? "Pro" : "Free"}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(key.created_at)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {key.last_used ? formatDate(key.last_used) : "—"}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDelete(key.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <TrashIcon className="size-4" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {keys.length === 0 && (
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
  -H "Authorization: Bearer ak_prod_xk7Q..." \\
  -F "file=@image.jpg"`}
          </pre>
          <div className="mt-4 rounded-lg border border-border bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
            <p className="font-medium text-foreground">Лимиты запросов</p>
            <ul className="mt-1.5 list-inside list-disc space-y-0.5 text-xs">
              <li>Free: 50 запросов в сутки</li>
              <li>Pro: без ограничений</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
