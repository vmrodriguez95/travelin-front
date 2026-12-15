// Defines every element and component of the design system. Shared by the
// library entry (`index.ts`) and the docs site layouts, so both register the
// same set of custom elements.
import.meta.glob('./components/c-*/c-*.ts', { eager: true })
import.meta.glob('./elements/e-*/e-*.ts', { eager: true })
