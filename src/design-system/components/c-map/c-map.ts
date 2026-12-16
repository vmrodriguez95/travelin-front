import { LitElement, html, css, unsafeCSS, type PropertyValues } from 'lit'
import { customElement, property, queryAsync, state } from 'lit/decorators.js'
import { classMap } from 'lit/directives/class-map.js'

// Types
import type { MapMarker, Poi, PoiHotel } from '@ds/types/pois.types'
import type { PoiChannelData } from '@ds/utils/poi-channel.utils'

// Controllers
import { ChannelController } from '@ds/controllers/channel.controller'

// Utils
import { loadGoogleMapsApi } from '@ds/utils/google-maps.utils'
import { getIconSvg } from '@ds/utils/icon.utils'
import {
  DAY_ACTIVE_EVENT,
  DAY_HOVER_CLEAR_EVENT,
  DAY_HOVER_EVENT,
  POI_CLEAR_EVENT,
  POI_HOVER_CLEAR_EVENT,
  POI_HOVER_EVENT,
  POI_MOVE_EVENT,
  POI_REMOVE_EVENT,
  POI_SELECT_EVENT,
  type DayActiveEventDetail,
  type DayHoverEventDetail,
  type PoiHoverEventDetail,
  type PoiRemoveEventDetail,
  type PoiSelectEventDetail
} from '@ds/utils/poi-channel.utils'

// Styles
import styles from './c-map.style.scss?inline'

@customElement('c-map')
export class CMap extends LitElement {

  static styles = css`${unsafeCSS(styles)}`

  @property({ type: String }) latitude = ''

  @property({ type: String }) longitude = ''

  @property({ type: String }) fullheight = 'full'

  @property({ type: String }) channel = ''

  @property({ type: String }) apiKey = ''

  @property({ type: String }) mapId = 'DEMO_MAP_ID'

  @property({ type: Number }) gap = 0

  @property({ type: Number }) bottomOffset = 40

  @property({ type: Number }) zoom = 12

  @property({ type: String }) activeKey = 'idPoi'

  @property({ type: Array }) markers: Array<MapMarker> = []

  @state() _height = 0

  @queryAsync('.c-map__viewport') _viewport!: Promise<HTMLElement>

  _selectedZoom = 15

  _google: any = null

  _mapsLibrary: any = null

  _markerLibrary: any = null

  _map: any = null

  _markerInstances = new Map<string, any>()

  _resizeHandler: (() => void) | null = null

  // Height is recomputed once per frame at most, however many resize events
  // the browser fires while the window is being dragged.
  private _resizeFrame = 0

  // Resolves once the Google libraries are loaded and the map exists. Every
  // sync awaits the same promise, so the map is only ever created once.
  private _mapReady: Promise<void> | null = null

  _lastMarkerClick = {
    id: '',
    time: 0
  }

  _selectedIdPoi = ''

  _initialLatitude = ''

  _initialLongitude = ''

  _initialZoom = 12

  _hoveredIdPoi = ''

  _hoveredDay = -1

  _activeValue = ''

  // Whether the last render showed the interactive map (rather than the
  // embed), to notice when the viewport element is swapped.
  private _isInteractive = false

  _markerStates = new Map<string, string>()

  _markerStyles = {
    default: {
      background: '#323232',
      borderColor: '#323232',
      iconColor: '#FFFFFF',
      scale: 1
    },
    hovered: {
      background: '#FC6D20',
      borderColor: '#FC6D20',
      iconColor: '#FFFFFF',
      scale: 1.15
    },
    selected: {
      background: '#FC6D20',
      borderColor: '#FC6D20',
      iconColor: '#FFFFFF',
      scale: 1.2
    }
  }

  private _channel = new ChannelController(
    this,
    () => this.channel,
    {
      [POI_SELECT_EVENT]: (detail) => this._onSelectionChange(detail),
      [POI_CLEAR_EVENT]: () => this._onSelectionClear(),
      [POI_HOVER_EVENT]: (detail) => this._onHoverChange(detail),
      [POI_HOVER_CLEAR_EVENT]: () => this._onHoverClear(),
      [POI_REMOVE_EVENT]: (detail) => this._onPoiRemove(detail),
      [POI_MOVE_EVENT]: (detail) => this._onPoiRemove(detail),
      [DAY_HOVER_EVENT]: (detail) => this._onDayHoverChange(detail),
      [DAY_HOVER_CLEAR_EVENT]: () => this._onDayHoverClear(),
      [DAY_ACTIVE_EVENT]: (detail) => this._onDayActiveChange(detail),
    }
  )

  connectedCallback(): void {
    super.connectedCallback()

    this._initialLatitude = this.latitude
    this._initialLongitude = this.longitude
    this._initialZoom = this.zoom


    this._activateFullHeight()
  }

  disconnectedCallback() {
    this._removeResizeHandler()

    super.disconnectedCallback()
  }

  // The first update already reports `markers`, `latitude` and `longitude`
  // as changed, so this also covers the initial setup.
  protected updated(changedProperties: PropertyValues<this>) {
    this._onViewportSwap()

    if (changedProperties.has('markers') || changedProperties.has('latitude') || changedProperties.has('longitude')) {
      this._setupMap()
    }
  }

  // Losing every marker swaps the map canvas for the embed iframe, and getting
  // one back renders a new, empty canvas. The old map stays bound to the
  // removed element, so it is dropped here and _setupMap builds a new one.
  // The full-height listener is moved to the new viewport as well.
  private _onViewportSwap() {
    const isInteractive = this._hasInteractiveMarkers()

    if (isInteractive === this._isInteractive) return

    this._isInteractive = isInteractive

    if (!isInteractive) this._resetMap()

    this._activateFullHeight()
  }

  private _resetMap() {
    this._markerInstances.forEach((markerInstance) => {
      markerInstance.map = null
    })

    this._markerInstances.clear()
    this._markerStates.clear()
    this._map = null
    this._mapReady = null
  }

  render() {
    const classes = classMap({
      'c-map': true,
      'c-map--height-auto': this.fullheight === 'auto'
    })

    return html`
      <div class=${classes}>
        ${this._hasInteractiveMarkers()
          ? html`<div class="c-map__viewport c-map__canvas" style=${this._getViewportStyle()}></div>`
          : html`
            <iframe
              class="c-map__viewport c-map__iframe"
              style=${this._getViewportStyle()}
              loading="lazy"
              allowfullscreen
              referrerpolicy="no-referrer-when-downgrade"
              src=${this._getEmbedSrc()}
            ></iframe>
          `
        }
      </div>
    `
  }

  private _getViewportStyle() {
    return this.fullheight === 'auto' || this._height === 0 ? '' : `height:${this._height}px;`
  }

  private _hasInteractiveMarkers() {
    return this.markers.length > 0 && Boolean(this.apiKey)
  }

  private _getEmbedSrc() {
    // if (this.apiKey && this.latitude && this.longitude) {
    //   return `https://www.google.com/maps/embed/v1/view?key=${this.apiKey}&center=${this.latitude},${this.longitude}&zoom=${this.zoom}`
    // }

    return `https://www.google.com/maps?q=${this.latitude},${this.longitude}&z=${this.zoom}&output=embed`
  }

  private _setHeight(height: number) {
    this._height = height
  }

  private _calcHeight(viewport: HTMLElement) {
    const height = window.innerHeight - viewport.offsetTop - this.bottomOffset - this.gap

    this._setHeight(height)
  }

  private _removeResizeHandler() {
    cancelAnimationFrame(this._resizeFrame)
    this._resizeFrame = 0

    if (!this._resizeHandler) return

    window.removeEventListener('resize', this._resizeHandler)
    this._resizeHandler = null
  }

  private _calcHeightOnResize(viewport: HTMLElement) {
    this._removeResizeHandler()

    this._resizeHandler = () => {
      if (this._resizeFrame) return

      this._resizeFrame = requestAnimationFrame(() => {
        this._resizeFrame = 0
        this._calcHeight(viewport)
      })
    }

    window.addEventListener('resize', this._resizeHandler)
  }

  private _activateFullHeight() {
    if (this.fullheight === 'full') {
      this._viewport.then((viewport: HTMLElement) => {
        this._calcHeight(viewport)
        this._calcHeightOnResize(viewport)
      })
    }
  }

  private _getMarkerPosition(marker: MapMarker) {
    return {
      lng: marker.coordinates[0],
      lat: marker.coordinates[1]
    }
  }

  private _getMapCenter() {
    return {
      lat: parseFloat(this.latitude) || 0,
      lng: parseFloat(this.longitude) || 0
    }
  }

  private _createMap(container: HTMLElement) {
    const { Map } = this._mapsLibrary

    this._map = new Map(container, {
      center: this._getMapCenter(),
      zoom: this.zoom,
      mapId: this.mapId,
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: false
    })
  }

  // Only the list changes here: the update it triggers syncs the map, and
  // the sync drops the instances that no longer have a marker.
  private _removePoiMarkers(idPoi: string) {
    this.markers = this.markers.filter((marker) => marker.idPoi !== idPoi && marker.id !== idPoi)

    if (this._selectedIdPoi === idPoi) {
      this._selectedIdPoi = ''
    }

    if (this._hoveredIdPoi === idPoi) {
      this._hoveredIdPoi = ''
    }
  }

  // Reconciles the map with `markers` by id: instances that left the list
  // are dropped, new ones are created, the rest only get their style refreshed
  // when their state changed. Nothing is torn down to be rebuilt.
  private _syncMarkers() {
    if (!this._map) return

    const displayed = this.markers
    const displayedIds = new Set(displayed.map((marker) => marker.id))

    this._markerInstances.forEach((markerInstance, id) => {
      if (displayedIds.has(id)) return

      markerInstance.map = null
      this._markerInstances.delete(id)
      this._markerStates.delete(id)
    })

    if (!displayed.length) return

    const bounds = new this._google.maps.LatLngBounds()

    displayed.forEach((marker) => {
      const position = this._getMarkerPosition(marker)

      if (this._markerInstances.has(marker.id)) {
        this._markerInstances.get(marker.id).position = position
        this._refreshMarkerStyle(marker)
      } else {
        this._createMarkerInstance(marker, position)
      }

      bounds.extend(position)
    })

    if (displayed.length === 1) {
      this._map.setCenter(this._getMarkerPosition(displayed[0]))
      this._map.setZoom(this._selectedZoom)
      return
    }

    this._map.fitBounds(bounds)

    if (this._selectedIdPoi) {
      this._focusPoiMarkers(this._selectedIdPoi)
    }
  }

  private _createMarkerInstance(marker: MapMarker, position: { lat: number, lng: number }) {
    const { AdvancedMarkerElement } = this._markerLibrary
    const markerInstance = new AdvancedMarkerElement({
      position,
      map: this._map,
      title: marker.label,
      content: this._createMarkerContent(marker),
      gmpClickable: true
    })

    markerInstance.addEventListener('gmp-click', () => this._onMarkerClick(marker))

    this._markerInstances.set(marker.id, markerInstance)
    this._markerStates.set(marker.id, this._getMarkerStateKey(marker))
  }

  private _getMarkerIcon(marker: MapMarker) {
    return marker.icon || 'location'
  }

  private _isActiveMarker(marker: MapMarker) {
    if (this._activeValue === '') return false

    return String((marker as unknown as Record<string, unknown>)[this.activeKey] ?? '') === this._activeValue
  }

  private _getMarkerStateKey(marker: MapMarker) {
    if (this._selectedIdPoi && marker.idPoi === this._selectedIdPoi) {
      return 'selected'
    }

    if (this._isActiveMarker(marker)) {
      return 'selected'
    }

    if (this._hoveredIdPoi && marker.idPoi === this._hoveredIdPoi) {
      return 'hovered'
    }

    if (this._hoveredDay >= 0 && marker.day === this._hoveredDay) {
      return 'hovered'
    }

    return 'default'
  }

  private _getMarkerStyle(marker: MapMarker) {
    return this._markerStyles[this._getMarkerStateKey(marker) as keyof typeof this._markerStyles]
  }

  private _refreshMarkerStyles() {
    if (!this._map || !this._markerLibrary || !this._markerInstances.size) return

    this.markers.forEach((marker) => this._refreshMarkerStyle(marker))
  }

  // The content is only rebuilt when the marker changes state; a hover over
  // one card leaves the other markers untouched.
  private _refreshMarkerStyle(marker: MapMarker) {
    const markerInstance = this._markerInstances.get(marker.id)

    if (!markerInstance) return

    const nextState = this._getMarkerStateKey(marker)

    if (this._markerStates.get(marker.id) === nextState) return

    this._markerStates.set(marker.id, nextState)
    markerInstance.content = this._createMarkerContent(marker)
  }

  private _setWrapperStyles(wrapper: HTMLDivElement, scale: number, bg: string, borderColor: string, isSelected: boolean) {
    wrapper.style.width = `${40 * scale}px`
    wrapper.style.height = `${40 * scale}px`
    wrapper.style.borderRadius = '999px'
    wrapper.style.display = 'flex'
    wrapper.style.alignItems = 'center'
    wrapper.style.justifyContent = 'center'
    wrapper.style.backgroundColor = bg
    wrapper.style.border = `2px solid ${borderColor}`
    wrapper.style.boxShadow = '0 6px 16px rgba(0, 0, 0, 0.22)'
    wrapper.style.cursor = 'pointer'
    wrapper.style.touchAction = 'manipulation'
    wrapper.style.userSelect = 'none'
    wrapper.style.transition = 'transform 0.2s ease'
    wrapper.style.transform = isSelected ? 'translateY(-2px)' : 'translateY(0)'
  }

  private _setIconStyles(icon: HTMLDivElement, size: number, color: string, marker: MapMarker) {
    icon.style.width = `${size}px`
    icon.style.height = `${size}px`
    icon.style.display = 'flex'
    icon.style.alignItems = 'center'
    icon.style.justifyContent = 'center'
    icon.style.color = color
    icon.innerHTML = this._normalizeMarkerSvg(this._getMarkerIcon(marker))
  }

  private _createMarkerContent(marker: MapMarker) {
    const markerStyle = this._getMarkerStyle(marker)
    const wrapper = document.createElement('div')
    const icon = document.createElement('div')
    const scale = markerStyle.scale
    const size = 24 * scale
    const isSelected = marker.idPoi === this._selectedIdPoi
    let pointerStart: { x: number, y: number } | null = null

    this._setWrapperStyles(wrapper, scale, markerStyle.background, markerStyle.borderColor, isSelected)
    this._setIconStyles(icon, size, markerStyle.iconColor, marker)

    wrapper.appendChild(icon)
    wrapper.addEventListener('pointerdown', (ev) => {
      pointerStart = { x: ev.clientX, y: ev.clientY }
    })

    wrapper.addEventListener('pointerup', (ev) => {
      if (!pointerStart) return

      const movement = Math.hypot(ev.clientX - pointerStart.x, ev.clientY - pointerStart.y)
      pointerStart = null

      if (movement > 6) return

      ev.preventDefault()
      ev.stopPropagation()
      this._onMarkerClick(marker)
    })

    return wrapper
  }

  private _normalizeMarkerSvg(iconName: string) {
    const svg = getIconSvg(iconName)

    if (!svg) return ''

    return svg.replace('<svg', '<svg style="width:100%;height:100%;display:block;fill:currentColor;"')
  }

  private _focusMarker(marker: MapMarker) {
    if (!this._map) return

    this._map.panTo(this._getMarkerPosition(marker))
    this._map.setZoom(this._selectedZoom)
  }

  private _isDuplicateMarkerClick(marker: MapMarker) {
    const now = Date.now()
    const isDuplicate = this._lastMarkerClick.id === marker.id && now - this._lastMarkerClick.time < 300

    this._lastMarkerClick = {
      id: marker.id,
      time: now
    }

    return isDuplicate
  }

  private _onMarkerClick(marker: MapMarker) {
    if (this._isDuplicateMarkerClick(marker)) return

    this._selectedIdPoi = marker.idPoi || marker.id
    this._refreshMarkerStyles()
    this._focusMarker(marker)

    if (!marker.data) return

    this._channel.dispatch<PoiSelectEventDetail>(POI_SELECT_EVENT, {
      data: marker.data,
      source: this,
      view: marker.view || 'detail'
    })
  }

  private async _setupMap() {
    if (!this._hasInteractiveMarkers()) return

    this._mapReady ??= this._initMap()

    try {
      await this._mapReady
    } catch (error) {
      // A failed load is not kept: the next change tries again.
      this._mapReady = null
      console.error(error)
      return
    }

    this._syncMarkers()
  }

  private async _initMap() {
    const container = await this._viewport

    this._google = await loadGoogleMapsApi(this.apiKey)

    const [mapsLibrary, markerLibrary] = await Promise.all([
      this._google.maps.importLibrary('maps'),
      this._google.maps.importLibrary('marker')
    ])

    this._mapsLibrary = mapsLibrary
    this._markerLibrary = markerLibrary

    // The markers may have gone while the libraries loaded, taking this
    // canvas with them: the next sync starts again on the new one.
    if (!container.isConnected) return

    this._createMap(container)
  }

  private _focusPoiMarkers(idPoi: string) {
    if (!this._map || !this.markers.length) return

    const selectedMarkers = this.markers.filter((marker) => marker.idPoi === idPoi || marker.id === idPoi)

    if (!selectedMarkers.length) return

    if (selectedMarkers.length === 1) {
      this._focusMarker(selectedMarkers[0])
      return
    }

    const bounds = new this._google.maps.LatLngBounds()

    selectedMarkers.forEach((marker) => {
      bounds.extend(this._getMarkerPosition(marker))
    })

    this._map.fitBounds(bounds)
  }

  private _onSelectionChange(detail: PoiSelectEventDetail) {
    this._selectedIdPoi = detail.data.id

    if (detail.source === this) return

    if (this._hasInteractiveMarkers()) {
      this._refreshMarkerStyles()
      this._focusPoiMarkers(this._selectedIdPoi)
      return
    }

    this._centerOnPoi(detail.data)
  }

  private _centerOnPoi(data: PoiChannelData) {
    const coordinates = (data as Poi | PoiHotel).coordinates

    if (!coordinates) return

    this.longitude = String(coordinates[0])
    this.latitude = String(coordinates[1])
    this.zoom = this._selectedZoom
  }

  private _onSelectionClear() {
    this._selectedIdPoi = ''

    if (this._hasInteractiveMarkers()) {
      this._syncMarkers()
      return
    }

    this._resetCenter()
  }

  private _resetCenter() {
    this.latitude = this._initialLatitude
    this.longitude = this._initialLongitude
    this.zoom = this._initialZoom
  }

  private _onHoverChange(detail: PoiHoverEventDetail) {
    this._hoveredIdPoi = detail.data.id

    if (this._hasInteractiveMarkers()) {
      this._refreshMarkerStyles()
    }
  }

  private _onHoverClear() {
    this._hoveredIdPoi = ''

    if (this._hasInteractiveMarkers()) {
      this._refreshMarkerStyles()
    }
  }

  private _onDayHoverChange(detail: DayHoverEventDetail) {
    this._hoveredDay = detail.day

    if (this._hasInteractiveMarkers()) {
      this._refreshMarkerStyles()
    }
  }

  private _onDayHoverClear() {
    this._hoveredDay = -1

    if (this._hasInteractiveMarkers()) {
      this._refreshMarkerStyles()
    }
  }

  private _onDayActiveChange(detail: DayActiveEventDetail) {
    this._activeValue = detail.value

    if (!this._hasInteractiveMarkers()) return

    this._refreshMarkerStyles()
  }

  private _onPoiRemove(detail: PoiRemoveEventDetail) {
    this._removePoiMarkers(detail.data.id)
  }
}
