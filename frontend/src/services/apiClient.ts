import axios, { AxiosError } from 'axios'
import { envConfig } from '../config/env'

export interface NormalizedApiError {
  message: string
  status?: number
  isNetworkError: boolean
}

export const apiClient = axios.create({
  baseURL: envConfig.apiBaseUrl,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
})

export function normalizeApiError(error: unknown): NormalizedApiError {
  if (axios.isAxiosError(error)) {
    const axiosError = error as AxiosError<{ detail?: string; message?: string }>
    const isNetworkError = !axiosError.response
    const detail =
      axiosError.response?.data?.detail ||
      axiosError.response?.data?.message ||
      axiosError.message

    return {
      message: isNetworkError
        ? `Backend unreachable at ${envConfig.apiBaseUrl} (FastAPI server not running yet).`
        : detail || 'Request failed.',
      status: axiosError.response?.status,
      isNetworkError,
    }
  }

  return {
    message: error instanceof Error ? error.message : 'Unexpected error occurred.',
    isNetworkError: false,
  }
}
