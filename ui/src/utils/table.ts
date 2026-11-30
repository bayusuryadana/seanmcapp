import { KeyboardEvent } from "react"
import { SxProps, Theme } from "@mui/material"

const rowSx: SxProps<Theme> = {
  cursor: 'pointer',
  '&:focus-visible': { outline: '2px solid', outlineColor: 'primary.main', outlineOffset: -2 },
}

// Props that make a table row open its item on click, tap or Enter/Space.
export const clickableRow = (onOpen: () => void) => ({
  hover: true,
  tabIndex: 0,
  onClick: onOpen,
  onKeyDown: (event: KeyboardEvent<HTMLTableRowElement>) => {
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      onOpen()
    }
  },
  sx: rowSx,
})
