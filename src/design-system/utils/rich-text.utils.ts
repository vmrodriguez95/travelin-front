import { html, type TemplateResult } from 'lit'

// Types
import type { RichTextFrame } from '@ds/types/rich-text.types'

// Only these tags, written without attributes, are rendered as markup.
// Anything else (other tags, attributes, handlers) stays as escaped text.
const RICH_TEXT_TAG = /<(\/?)(strong|em|br)\s*\/?>/gi

function wrapRichTextTag(tag: string, children: unknown[]): TemplateResult {
  return tag === 'em' ? html`<em>${children}</em>` : html`<strong>${children}</strong>`
}

// Renders a message with light inline markup (<strong>, <em>, <br>) without
// unsafeHTML: text is always interpolated by Lit, so it is escaped. Unmatched
// closing tags are shown as text and unclosed tags are closed at the end.
export function renderRichText(text: string | null | undefined): unknown[] {
  const root: unknown[] = []
  const stack: RichTextFrame[] = []
  const current = () => stack.at(-1)?.children ?? root
  let lastIndex = 0

  if (!text) return root

  for (const match of text.matchAll(RICH_TEXT_TAG)) {
    const [raw, closing, name] = match
    const tag = name.toLowerCase()

    if (match.index > lastIndex) current().push(text.slice(lastIndex, match.index))
    lastIndex = match.index + raw.length

    if (tag === 'br') {
      if (!closing) current().push(html`<br>`)
      continue
    }

    if (!closing) {
      stack.push({ tag, children: [] })
      continue
    }

    if (stack.at(-1)?.tag === tag) {
      const frame = stack.pop()!
      current().push(wrapRichTextTag(frame.tag, frame.children))
    } else {
      current().push(raw)
    }
  }

  if (lastIndex < text.length) current().push(text.slice(lastIndex))

  while (stack.length) {
    const frame = stack.pop()!
    current().push(wrapRichTextTag(frame.tag, frame.children))
  }

  return root
}
