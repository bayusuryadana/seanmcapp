import { SvgIconComponent } from "@mui/icons-material"
import AccountBalanceWalletIcon from "@mui/icons-material/AccountBalanceWallet"
import ShowChartIcon from "@mui/icons-material/ShowChart"
import DescriptionIcon from "@mui/icons-material/Description"
import SportsEsportsIcon from "@mui/icons-material/SportsEsports"

export interface AppEntry {
  title: string
  description: string
  // Omit for apps that are not built yet.
  path?: string
  icon: SvgIconComponent
  color: string
  // Needs the wallet login.
  locked?: boolean
  soon?: boolean
}

// Everything shown on the home page. Add a new app by adding an entry here.
export const APPS: AppEntry[] = [
  { title: 'Wallet', description: 'Track money and allocations', path: '/wallet', icon: AccountBalanceWalletIcon, color: '#42a5f5', locked: true },
  { title: 'Stocks', description: 'Portfolio and wishlist', path: '/wallet/stock', icon: ShowChartIcon, color: '#66bb6a', locked: true },
  { title: 'Resume', description: 'Who I am and what I do', path: '/resume', icon: DescriptionIcon, color: '#ab47bc' },
  { title: 'Games', description: 'Something fun, later', icon: SportsEsportsIcon, color: '#ffa726', soon: true },
]
