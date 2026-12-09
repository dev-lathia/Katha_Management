import { createContext, useContext } from 'react'

export const ToastContext = createContext(null)
export const DataContext = createContext(null)

export function useToastContext() {
  return useContext(ToastContext)
}

export function useDataContext() {
  return useContext(DataContext)
}
