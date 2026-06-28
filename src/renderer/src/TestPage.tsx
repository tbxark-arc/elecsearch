import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { Button } from "./components/ui/button.js"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./components/ui/card.js"
import { Input } from "./components/ui/input.js"
import { Label } from "./components/ui/label.js"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./components/ui/select.js"
import { Textarea } from "./components/ui/textarea.js"

type Endpoint = 'health' | 'engines' | 'search'

const engines = [
  { value: "google", label: "Google" },
  { value: "bing", label: "Bing" },
  { value: "baidu", label: "Baidu" },
  { value: "sogou-wechat", label: "Sogou WeChat" },
]

const freshnessOptions = [
  { value: "", label: "None" },
  { value: "hour", label: "Hour" },
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
]

export function TestPage() {
  const [baseUrl, setBaseUrl] = useState("")
  const [endpoint, setEndpoint] = useState<Endpoint>("search")
  const [loading, setLoading] = useState(false)
  const [response, setResponse] = useState("")
  const [error, setError] = useState("")

  const [query, setQuery] = useState("electron")
  const [engine, setEngine] = useState("google")
  const [count, setCount] = useState(5)
  const [freshness, setFreshness] = useState("")
  const [region, setRegion] = useState("")
  const [safeSearch, setSafeSearch] = useState(true)

  useEffect(() => {
    if (window.electronAPI?.getBaseUrl) {
      window.electronAPI.getBaseUrl().then(setBaseUrl).catch(() => setBaseUrl(""))
    } else {
      setBaseUrl("http://127.0.0.1:3780")
    }
  }, [])

  const send = async () => {
    if (!window.electronAPI?.apiRequest) {
      setError("Electron API is not available in browser preview")
      return
    }
    setLoading(true)
    setResponse("")
    setError("")
    try {
      let result: unknown
      if (endpoint === "health") {
        result = await window.electronAPI.apiRequest("GET", "/health")
      } else if (endpoint === "engines") {
        result = await window.electronAPI.apiRequest("GET", "/engines")
      } else {
        const body: Record<string, unknown> = {
          query,
          engine,
          count,
          safeSearch,
        }
        if (freshness) body.freshness = freshness
        if (region) body.region = region
        result = await window.electronAPI.apiRequest("POST", "/search", body)
      }
      setResponse(JSON.stringify(result, null, 2))
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  const endpointTabs: { key: Endpoint; label: string }[] = [
    { key: "health", label: "Health" },
    { key: "engines", label: "Engines" },
    { key: "search", label: "Search" },
  ]

  return (
    <div className="min-h-screen bg-background p-6">
      <Card className="mx-auto w-full max-w-3xl">
        <CardHeader>
          <div className="flex items-start justify-between">
            <div>
              <CardTitle>API Test Console</CardTitle>
              <CardDescription>
                Test the local search API endpoints. Base URL: {baseUrl || "loading..."}
              </CardDescription>
            </div>
            <Button asChild variant="outline" size="sm">
              <Link to="/">Back to Settings</Link>
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex gap-2">
            {endpointTabs.map((tab) => (
              <Button
                key={tab.key}
                variant={endpoint === tab.key ? "default" : "secondary"}
                onClick={() => setEndpoint(tab.key)}
                className="flex-1"
              >
                {tab.label}
              </Button>
            ))}
          </div>

          {endpoint === "search" && (
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="query">Query</Label>
                <Input
                  id="query"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search query"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="engine">Engine</Label>
                  <Select value={engine} onValueChange={setEngine}>
                    <SelectTrigger id="engine">
                      <SelectValue placeholder="Select engine" />
                    </SelectTrigger>
                    <SelectContent>
                      {engines.map((e) => (
                        <SelectItem key={e.value} value={e.value}>
                          {e.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="count">Count</Label>
                  <Input
                    id="count"
                    type="number"
                    min={1}
                    max={20}
                    value={count}
                    onChange={(e) => setCount(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="freshness">Freshness</Label>
                  <Select value={freshness} onValueChange={setFreshness}>
                    <SelectTrigger id="freshness">
                      <SelectValue placeholder="Select freshness" />
                    </SelectTrigger>
                    <SelectContent>
                      {freshnessOptions.map((f) => (
                        <SelectItem key={f.value || "none"} value={f.value}>
                          {f.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="region">Region</Label>
                  <Input
                    id="region"
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    placeholder="en-US"
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="safeSearch"
                  type="checkbox"
                  checked={safeSearch}
                  onChange={(e) => setSafeSearch(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                <Label htmlFor="safeSearch" className="cursor-pointer">Safe Search</Label>
              </div>
            </div>
          )}

          {endpoint !== "search" && (
            <p className="text-sm text-muted-foreground">
              This endpoint requires no parameters.
            </p>
          )}

          <div className="space-y-2">
            <Label htmlFor="response">Response</Label>
            <Textarea
              id="response"
              readOnly
              value={error || response || "Click Send to see the response JSON"}
              className={`min-h-[240px] font-mono text-xs ${error ? "text-red-500" : ""}`}
            />
          </div>
        </CardContent>
        <CardFooter>
          <Button className="w-full" onClick={send} disabled={loading}>
            {loading ? "Sending..." : "Send Request"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  )
}
