export interface Notification {
  image?: string
  logo?: string
  name: string
  // Plain text; only <strong>, <em> and <br> without attributes render as markup
  text: string
  date: string
  confirm: boolean
}
