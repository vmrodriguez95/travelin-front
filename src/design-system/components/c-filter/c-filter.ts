import { LitElement, html, css, unsafeCSS, type PropertyValues } from 'lit'
import { customElement, property, state } from 'lit/decorators.js'
import { map } from 'lit/directives/map.js'

// Types
import type { Filter, FilterChangeDetail } from './c-filter.types'

// Controllers
import { ChannelController } from '@ds/controllers/channel.controller'

// Requests
import { SimpleGetClient } from '@ds/requests/index.ts'

// Utils
import { debounce } from '../../utils/action.utils.ts'
import { filterCollection } from '../../utils/filter.utils.ts'
import { isSilentRequestError } from '../../utils/request.utils.ts'
import { FILTER_CHANGE_EVENT } from '@ds/utils/poi-channel.utils'

// Styles
import styles from './c-filter.style.scss?inline'

@customElement('c-filter')
export class CFilter extends LitElement {

  @property({ type: String }) api = ""

  @property({ type: String }) placeholder = ""

  @property({ type: Array}) filters: Array<Filter> = []

  // Pairs this filter with the list it drives, so two filter/list pairs on
  // the same page do not hear each other.
  @property({ type: String }) channel = ''

  // Undefined while there are no filters: only the search applies then.
  @state() active?: Filter

  @state() query = ""

  private _items: Array<Record<string, unknown>> = []

  // The dataset is fetched once. Every caller awaits the same promise, so a
  // second keystroke during the load waits for the data instead of filtering
  // an empty list.
  private _loadPromise: Promise<void> | null = null

  private _client = new SimpleGetClient()

  private _abort?: AbortController

  private _debouncedApply = debounce(() => this._apply(), 300)

  private _channel = new ChannelController(this, () => this.channel, {})

  static styles = css`${unsafeCSS(styles)}`

  // The filters may arrive after the element connects, or change later: the
  // active one is picked again whenever it is no longer among them.
  protected willUpdate(changed: PropertyValues<this>): void {
    if (changed.has('filters') && !this.filters.includes(this.active as Filter)) {
      this.active = this.getDefaultFilter()
    }
  }

  disconnectedCallback(): void {
    this._abort?.abort()
    this._abort = undefined

    super.disconnectedCallback()
  }

  render() {
    return html`
      <div class="c-filter">
        <div class="c-filter__field">
          <e-icon class="c-filter__icon" icon="search" size="m"></e-icon>
          <input
            class="c-filter__input"
            type="search"
            name="search"
            .value=${this.query}
            placeholder=${this.placeholder}
            @input=${this._onInput}
          />
        </div>
        <ul class="c-filter__list">
          ${map(this.filters, (filter) => html`
            <li class="c-filter__item">
              <button
                type="button"
                class="c-filter__button"
                ?active=${this.active?.value === filter.value}
                @click=${() => this._onFilter(filter)}
              >
                <e-icon icon=${filter.icon} size="s"></e-icon>
                <span class="c-filter__text">${filter.label}</span>
              </button>
            </li>
          `)}
        </ul>
      </div>
    `
  }

  private _onInput(ev: Event) {
    this.query = (ev.target as HTMLInputElement).value

    this._debouncedApply()
  }

  private _onFilter(filter: Filter) {
    if (this.active?.value === filter.value) return

    this.active = filter

    this._apply()
  }

  // Fetches the dataset once, lazily, on the first user interaction. The list
  // is never touched on page load — only when the user searches or filters.
  private _load(): Promise<void> {
    if (!this.api) return Promise.resolve()

    this._loadPromise ??= this._fetchItems()

    return this._loadPromise
  }

  private async _fetchItems() {
    const controller = new AbortController()
    this._abort = controller

    try {
      const json = await this._client.get<{ data?: unknown }>(this.api, '', controller.signal)

      this._items = Array.isArray(json?.data) ? json.data : []
    } catch (e: unknown) {
      // A failed load is not cached: the next interaction tries again.
      this._loadPromise = null

      if (isSilentRequestError(e)) return

      console.error(e)
      this._items = []
    } finally {
      if (this._abort === controller) this._abort = undefined
    }
  }

  private async _apply() {
    await this._load()

    const filter = this.active?.value ?? ''
    const detail: FilterChangeDetail = {
      data: filterCollection(this._items, this.query, filter),
      query: this.query.trim(),
      filter
    }

    this._channel.dispatch<FilterChangeDetail>(FILTER_CHANGE_EVENT, detail)

    // Also announced on the DOM for listeners outside the design system.
    this.dispatchEvent(new CustomEvent<FilterChangeDetail>('filter:change', {
      detail,
      bubbles: true,
      composed: true
    }))
  }

  getDefaultFilter(): Filter | undefined {
    return this.filters.find((filter) => filter.default) || this.filters[0]
  }
}
