import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Button } from "./components/ui/button.js"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/ui/card.js"
import { Input } from "./components/ui/input.js"
import { Label } from "./components/ui/label.js"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select.js"
import type { Settings } from "./types.js"

const engines = [
  { value: "google", label: "Google" },
  { value: "bing", label: "Bing" },
  { value: "baidu", label: "Baidu" },
  { value: "sogou-wechat", label: "Sogou WeChat" },
]

export function App() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [status, setStatus] = useState("")

  useEffect(() => {
    let active = true
    const api = window.electronAPI
    if (!api) {
      if (active) {
        setSettings({
          server: { host: '127.0.0.1', port: 3780, rateLimitPerMinute: 30 },
          browser: { proxy: null, maxContexts: 2 },
          defaultEngine: 'google'
        })
      }
      return
    }
    api.getSettings().then((s) => {
      if (active) setSettings(s)
    })
    api.onSettingsLoad((s) => setSettings(s))
    return () => {
      active = false
    }
  }, [])

  const update = (patch: Partial<Settings>) => {
    setSettings((prev) => (prev ? { ...prev, ...patch } : prev))
  }

  const updateServer = (patch: Partial<Settings["server"]>) => {
    setSettings((prev) => (prev ? { ...prev, server: { ...prev.server, ...patch } } : prev))
  }

  const updateBrowser = (patch: Partial<Settings["browser"]>) => {
    setSettings((prev) => (prev ? { ...prev, browser: { ...prev.browser, ...patch } } : prev))
  }

  const collect = (): Partial<Settings> => {
    if (!settings) return {}
    return {
      server: {
        host: settings.server.host,
        port: settings.server.port,
        rateLimitPerMinute: settings.server.rateLimitPerMinute,
      },
      browser: {
        proxy: settings.browser.proxy?.trim() || null,
        maxContexts: settings.browser.maxContexts,
      },
      defaultEngine: settings.defaultEngine,
    }
  }

  const handleSave = async () => {
    if (window.electronAPI) {
      await window.electronAPI.setSettings(collect())
    }
    setStatus("Saved. Restart server to apply host/port changes.")
    setTimeout(() => setStatus(""), 3000)
  }

  const handleRestart = async () => {
    if (window.electronAPI) {
      await window.electronAPI.setSettings(collect())
      await window.electronAPI.restartServer()
    }
    setStatus("Server restarted.")
    setTimeout(() => setStatus(""), 3000)
  }

  if (!settings) {
    return (
      <div className="flex h-screen items-center justify-center">
        <p className="text-muted-foreground">Loading settings...</p>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <Card className="mx-auto w-full max-w-md">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>Local Search API Settings</CardTitle>
              <CardDescription>Configure your local search API server.</CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/test">API Test</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="host">Host</Label>
            <Input
              id="host"
              value={settings.server.host}
              onChange={(e) => updateServer({ host: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="port">Port</Label>
              <Input
                id="port"
                type="number"
                value={settings.server.port}
                onChange={(e) => updateServer({ port: Number(e.target.value) })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="maxContexts">Max Browser Contexts</Label>
              <Input
                id="maxContexts"
                type="number"
                value={settings.browser.maxContexts}
                onChange={(e) => updateBrowser({ maxContexts: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="defaultEngine">Default Engine</Label>
            <Select
              value={settings.defaultEngine}
              onValueChange={(value) => update({ defaultEngine: value })}
            >
              <SelectTrigger id="defaultEngine">
                <SelectValue placeholder="Select engine" />
              </SelectTrigger>
              <SelectContent>
                {engines.map((engine) => (
                  <SelectItem key={engine.value} value={engine.value}>
                    {engine.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="rateLimit">Rate Limit (req/min)</Label>
            <Input
              id="rateLimit"
              type="number"
              value={settings.server.rateLimitPerMinute}
              onChange={(e) => updateServer({ rateLimitPerMinute: Number(e.target.value) })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="proxy">Proxy (optional)</Label>
            <Input
              id="proxy"
              type="text"
              placeholder="http://proxy:8080"
              value={settings.browser.proxy || ""}
              onChange={(e) => updateBrowser({ proxy: e.target.value })}
            />
          </div>
        </CardContent>
        <CardFooter className="flex flex-col gap-4">
          <div className="flex w-full gap-3">
            <Button className="flex-1" onClick={handleSave}>
              Save
            </Button>
            <Button variant="secondary" className="flex-1" onClick={handleRestart}>
              Restart Server
            </Button>
          </div>
          {status && (
            <p className="w-full text-center text-sm text-green-600 dark:text-green-400">
              {status}
            </p>
          )}
        </CardFooter>
      </Card>
    </div>
  )
}
