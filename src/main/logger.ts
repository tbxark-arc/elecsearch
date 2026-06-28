import pino from 'pino'

export const logger = pino({
  level: process.env.LOG_LEVEL || 'info',
  transport:
    process.env.NODE_ENV === 'development'
      ? {
          target: 'pino-pretty',
          options: { colorize: true }
        }
      : undefined
})

export function sanitizeQuery(query: string): string {
  return query.length > 100 ? `${query.slice(0, 100)}...` : query
}
