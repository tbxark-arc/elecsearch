import Fastify from 'fastify'
import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import { z } from 'zod'
import type { BrowserManager } from '../browser/BrowserManager.js'
import { SearchService } from '../search/SearchService.js'
import { ADAPTERS } from '../search/adapters.js'
import { logger, sanitizeQuery } from '../logger.js'

const searchBodySchema = z.object({
  query: z.string().min(1).max(400),
  engine: z.string().default('google'),
  count: z.number().int().min(1).max(20).default(10),
  freshness: z.enum(['hour', 'day', 'week', 'month', 'year']).optional(),
  region: z.string().optional(),
  safeSearch: z.boolean().default(true)
})

export interface ServerConfig {
  host: string
  port: number
  corsOrigins: string[]
  rateLimitPerMinute: number
}

export async function createServer(browser: BrowserManager, config: ServerConfig, proxy?: string | null) {
  const app = Fastify({
    loggerInstance: logger.child({ component: 'http' })
  })

  await app.register(cors, {
    origin: config.corsOrigins.length > 0 ? config.corsOrigins : true
  })

  await app.register(rateLimit, {
    max: config.rateLimitPerMinute,
    timeWindow: '1 minute'
  })

  const searchService = new SearchService(browser, proxy)

  app.get('/health', async () => {
    return {
      status: 'ok',
      browser: 'ready',
      uptimeSeconds: Math.floor(process.uptime()),
      version: '0.1.0'
    }
  })

  app.get('/engines', async () => {
    return {
      engines: ADAPTERS.map((a) => ({
        id: a.id,
        name: a.name,
        maxCount: a.maxCount,
        supportsFreshness: a.supportsFreshness
      }))
    }
  })

  app.post('/search', async (request, reply) => {
    const parsed = searchBodySchema.safeParse(request.body)
    if (!parsed.success) {
      logger.warn({ path: '/search', error: 'invalid_body' }, 'request validation failed')
      return reply.status(400).send({
        success: false,
        error: {
          code: 'invalid_body',
          message: parsed.error.issues.map((i) => i.message).join('; ')
        }
      })
    }

    const { query, engine, count } = parsed.data
    logger.info(
      {
        ip: request.ip,
        engine,
        count,
        query: sanitizeQuery(query)
      },
      'search request'
    )

    const result = await searchService.search(parsed.data)
    if (!result.success) {
      const status = errorToStatus(result.error.code)
      logger.warn(
        {
          ip: request.ip,
          engine,
          code: result.error.code,
          query: sanitizeQuery(query)
        },
        'search failed'
      )
      return reply.status(status).send(result)
    }

    logger.info(
      {
        ip: request.ip,
        engine: result.meta.engine,
        returnedCount: result.meta.returnedCount,
        durationMs: result.meta.durationMs,
        query: sanitizeQuery(query)
      },
      'search success'
    )
    return reply.send(result)
  })

  return app
}

function errorToStatus(code: string): number {
  switch (code) {
    case 'missing_query':
    case 'query_too_long':
    case 'unsupported_engine':
    case 'invalid_count':
    case 'invalid_body':
      return 400
    case 'rate_limited':
      return 429
    case 'engine_blocked':
      return 503
    case 'timeout':
      return 504
    default:
      return 500
  }
}

export async function startServer(browser: BrowserManager, config: ServerConfig, proxy?: string | null) {
  const app = await createServer(browser, config, proxy)
  await app.listen({ host: config.host, port: config.port })
  logger.info({ host: config.host, port: config.port }, 'server listening')
  return app
}
