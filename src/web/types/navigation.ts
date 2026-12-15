import type { SIMULATOR_ROUTES } from '@web/utils/navigation.utils'

export type SimulatorView = keyof typeof SIMULATOR_ROUTES

export type AppMenuSection = 'home' | 'trips' | 'settings' | 'vault' | 'profile' | ''
