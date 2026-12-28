import { createContext, useContext, useLayoutEffect, useState } from 'react'
import type { ReactNode } from 'react'
import tomatoEgg from './assets/pixel-kitchen/pixel-recipe-001.png'
import beefNoodles from './assets/pixel-kitchen/pixel-recipe-002.png'
import mapoTofu from './assets/pixel-kitchen/pixel-recipe-003.png'

export const themeIds = ['paper-kitchen', 'pixel-kitchen'] as const
export type ThemeId = (typeof themeIds)[number]

interface ThemeDefinition {
  label: string
  description: string
  chromeColor: string
  recipeArt?: Readonly<Record<string, string | undefined>>
}

export const themes: Readonly<Record<ThemeId, ThemeDefinition>> = {
  'paper-kitchen': {
    label: 'Paper Kitchen',
    description: 'Black-and-white comic outlines',
    chromeColor: '#ffffff',
  },
  'pixel-kitchen': {
    label: 'Pixel Kitchen',
    description: 'Retro inventory and pixel food icons',
    chromeColor: '#171d2d',
    recipeArt: { 'recipe-001': tomatoEgg, 'recipe-002': beefNoodles, 'recipe-003': mapoTofu },
  },
}

const storageKey = 'recipe-assistant-theme'
const defaultTheme: ThemeId = 'paper-kitchen'
const ThemeContext = createContext<{ theme: ThemeId; setTheme: (theme: ThemeId) => void }>({
  theme: defaultTheme,
  setTheme: () => {},
})

function readTheme(): ThemeId {
  try {
    const stored = localStorage.getItem(storageKey)
    if (stored === 'pixel' || stored === 'pixel-kitchen') return 'pixel-kitchen'
  } catch { /* The theme can still change in this session. */ }
  return defaultTheme
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState(readTheme)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themes[theme].chromeColor)
    try { localStorage.setItem(storageKey, theme) } catch { /* Local storage may be unavailable. */ }
  }, [theme])

  return <ThemeContext.Provider value={{ theme, setTheme }}>{children}</ThemeContext.Provider>
}

export function useTheme() {
  return useContext(ThemeContext)
}
