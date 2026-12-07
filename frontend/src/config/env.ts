export interface AppEnvConfig {
  apiBaseUrl: string
  useMockData: boolean
  appName: string
}

const rawApiBaseUrl = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() ?? ''
const rawUseMock = (import.meta.env.VITE_USE_MOCK_DATA as string | undefined)?.trim()
const rawAppName = (import.meta.env.VITE_APP_NAME as string | undefined)?.trim()

export const envConfig: AppEnvConfig = {
  apiBaseUrl: rawApiBaseUrl.replace(/\/+$/, '') || 'http://localhost:8000',
  // Default to mock/demo mode unless explicitly disabled and a backend is running
  useMockData: rawUseMock === undefined ? true : rawUseMock.toLowerCase() !== 'false',
  appName: rawAppName || 'EmoSpeak',
}
