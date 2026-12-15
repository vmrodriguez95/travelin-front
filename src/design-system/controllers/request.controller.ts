import type { ReactiveController, ReactiveControllerHost } from 'lit'
import { StaleResponseError } from '@ds/requests/requests.error.ts'
import type { GetClient } from '@ds/requests/requests.types.ts'

export class SimpleRequestController implements ReactiveController {

  private host: ReactiveControllerHost
  private client: GetClient

  private abortController?: AbortController
  private requestId = 0

  // Cache simple en memoria (FIFO)
  private cache = new Map<string, unknown>()
  private readonly maxCacheSize = 50

  loading = false

  constructor(host: ReactiveControllerHost, client: GetClient) {
    this.host = host
    this.client = client
    host.addController(this)
  }

  hostDisconnected() {
    this.abort()
  }

  abort() {
    this.abortController?.abort()
    this.abortController = undefined
    this.requestId++

    if (this.loading) {
      this.loading = false
      this.host.requestUpdate()
    }
  }

  async get<T>(path: string, query: string): Promise<T> {

    if (!query.trim()) {
      throw new Error('Query cannot be empty')
    }

    // TODO: cambiar `query` por un nombre de parámetro variable y permitir varios parámetros en la query
    const cacheKey = `${path}?query=${query.trim()}`

    // A new query always supersedes the one in flight, even when it is
    // answered from the cache: otherwise the older response could land later
    // and overwrite this one.
    this.abort()

    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey) as T
    }

    const currentRequestId = ++this.requestId

    this.abortController = new AbortController()
    this.loading = true
    this.host.requestUpdate()

    try {
      const data = await this.client.get<T>(path, query, this.abortController.signal)

      if (currentRequestId !== this.requestId) {
        throw new StaleResponseError()
      }

      this.cache.set(cacheKey, data)

      if (this.cache.size > this.maxCacheSize) {
        const first = this.cache.keys().next()
        if (!first.done) this.cache.delete(first.value)
      }

      return data

    } finally {
      if (currentRequestId === this.requestId) {
        this.loading = false
        this.host.requestUpdate()
      }
    }
  }
}
