import { LitElement, html, css, unsafeCSS } from 'lit'
import { customElement, property, query } from 'lit/decorators.js'

// Controllers
import { ChannelController } from '@ds/controllers/channel.controller'

// Utils
import { MODAL_OPEN_EVENT } from '@ds/utils/poi-channel.utils'

// Styles
import styles from './c-modal.style.scss?inline'

@customElement('c-modal')
export class CModal extends LitElement {

  @property({ type: String }) id = 'modal'

  @property({ type: String }) close = 'Cerrar modal'

  @property({ type: String }) channel = ''

  @query('dialog') _dialog!: HTMLDialogElement

  private _closeTimer?: number

  private _channel = new ChannelController(
    this,
    () => this.channel,
    {
      [MODAL_OPEN_EVENT]: () => this.showModal(),
    }
  )

  static styles = css`${unsafeCSS(styles)}`

  render() {
    return html`
      <dialog class="c-modal" aria-modal="true">
        <div class="c-modal__content">
          <button class="c-modal__close" type="button" @click=${this.closeModal} aria-label=${this.close}>
            <e-icon icon="close" size="m"></e-icon>
          </button>
          <slot name="title"></slot>
          <slot name="description"></slot>
          <slot></slot>
        </div>
      </dialog>
    `
  }

  firstUpdated() {
    this._dialog.addEventListener('click', (e) => {
      if (e.target === this._dialog) this.closeModal()
    })

    this._dialog.addEventListener('cancel', (event) => {
      event.preventDefault()
      this.closeModal()
    })

    // Anything inside the modal that talks to the server (e-fetch, a fetched
    // c-form) announces success with a composed `fetch-success`, so one
    // listener on the host covers both cloned templates and static content.
    this.addEventListener('fetch-success', () => this.closeModal())
  }

  showModal(template: HTMLTemplateElement | undefined = undefined) {
    // Reopening while the close animation runs keeps the dialog open: the
    // pending close must not shut the modal that is being shown now.
    this._cancelPendingClose()

    if (template) {
      this.innerHTML = ''
      this.appendChild(template.content.cloneNode(true))
    }

    this._syncA11yReferences()

    if (!this._dialog.open) this._dialog.showModal()
  }

  closeModal() {
    if (!this._dialog.open || this._closeTimer !== undefined) return

    this._dialog.classList.add('is-closing')

    this._closeTimer = window.setTimeout(() => {
      this._closeTimer = undefined
      this._dialog.close()
      this._dialog.classList.remove('is-closing')
    }, 201)

    this.dispatchEvent(new CustomEvent('modal-close', { bubbles: true, composed: true }))
  }

  private _cancelPendingClose() {
    if (this._closeTimer === undefined) return

    window.clearTimeout(this._closeTimer)
    this._closeTimer = undefined
    this._dialog.classList.remove('is-closing')
  }

  // The title names the dialog and the description describes it. Both live in
  // the light DOM while the dialog lives in the shadow root, where an id
  // reference would not resolve, so they are linked as element references.
  // Browsers without ARIA element reflection get the title text as aria-label.
  private _syncA11yReferences() {
    const title = this.querySelector<HTMLElement>('[slot="title"]')
    const description = this.querySelector<HTMLElement>('[slot="description"]')

    if ('ariaLabelledByElements' in Element.prototype) {
      this._dialog.ariaLabelledByElements = title ? [title] : null
      this._dialog.ariaDescribedByElements = description ? [description] : null
      return
    }

    const label = title?.textContent?.trim()

    if (label) {
      this._dialog.setAttribute('aria-label', label)
    } else {
      this._dialog.removeAttribute('aria-label')
    }
  }
}
