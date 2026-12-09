import { StrictMode } from 'react'
import ReactDOM from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router-dom'
import { CssBaseline, ThemeProvider } from '@mui/material'
import { theme } from './theme'
import { HomePage } from './features/home/HomePage'
import { ResumePage } from './features/resume/ResumePage'
import { LoginPage, WalletLayout } from './features/auth/AuthPages'
import { WalletPage } from './features/wallet/WalletPage'
import { StockPage } from './features/stock/StockPage'
import './index.css'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => console.error('Service worker registration failed:', error))
  })
}

const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/resume', element: <ResumePage /> },
  { path: '/wallet/login', element: <LoginPage /> },
  { element: <WalletLayout />, children: [{ path: '/wallet', element: <WalletPage /> }, { path: '/wallet/stock', element: <StockPage /> }] },
])

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <RouterProvider router={router} />
    </ThemeProvider>
  </StrictMode>,
)
