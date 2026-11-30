import { render, screen } from '@testing-library/react'
import { StatusChip } from './StatusChip'
import { StockSignal } from '../utils/model'

describe('StatusChip', () => {
  it.each<[StockSignal, string]>([
    ['time_to_sell', 'Time to sell'],
    ['consider_sell_or_double_down', 'Consider sell or double-down'],
    ['consider_double_down', 'Consider double-down'],
    ['good_price_to_add', 'Good price to add'],
    ['near_target', 'Near target'],
    ['hold', 'Hold'],
    ['buy_zone', 'In buy zone'],
    ['no_price', 'No price'],
  ])('renders %s as "%s"', (signal, label) => {
    render(<StatusChip signal={signal} />)
    expect(screen.getByText(label)).toBeInTheDocument()
  })

  it('renders nothing for watch or a missing signal', () => {
    const { container, rerender } = render(<StatusChip signal="watch" />)
    expect(container).toBeEmptyDOMElement()
    rerender(<StatusChip />)
    expect(container).toBeEmptyDOMElement()
  })
})
