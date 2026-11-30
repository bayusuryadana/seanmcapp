import ReactDOM from 'react-dom/client'
import { Home } from './Home'
import './index.css'
import { createBrowserRouter, RouterProvider } from "react-router-dom"
import { Wallet } from './pages/Wallet'
import { WalletLogin } from './pages/WalletLogin'
import { UserProvider } from './UserContext'
import { StrictMode } from 'react'
import { WalletDashboard } from './pages/WalletDashboard'
import { StockDashboard } from './pages/StockDashboard'
import { Resume } from './pages/Resume'

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((error) => {
      console.error('Service worker registration failed:', error)
    })
  })
}

const router = createBrowserRouter([
  {
    path: "/",
    element: <Home />
  },
  {
    path: "/resume",
    element: <Resume />
  },
  {
    path: "/wallet/login",
    element: <WalletLogin />
  },
  {
    element: <Wallet />,
    children: [
      {
        path: "/wallet",
        element: <WalletDashboard />
      },
      {
        path: "/wallet/stock",
        element: <StockDashboard />
      },
    ]
  },
]);

ReactDOM.createRoot(document.getElementById('root')!).render(
  <StrictMode>
      <UserProvider>
        <RouterProvider router={router} />
      </UserProvider>
  </StrictMode>,
)
