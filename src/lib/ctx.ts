import { createContext, useContext } from 'react'
import type { W } from './workspace'

export const WCtx = createContext<W | null>(null)

export function useW(): W {
  const w = useContext(WCtx)
  if (!w) throw new Error('Workspace context is missing')
  return w
}
