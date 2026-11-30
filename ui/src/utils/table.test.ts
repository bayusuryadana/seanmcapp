import { clickableRow } from './table'

describe('clickableRow', () => {
  const press = (props: ReturnType<typeof clickableRow>, key: string, same = true) => {
    const target = {}
    const preventDefault = jest.fn()
    props.onKeyDown({ key, target, currentTarget: same ? target : {}, preventDefault } as never)
    return preventDefault
  }

  it('opens on click, Enter and Space', () => {
    const onOpen = jest.fn()
    const props = clickableRow(onOpen)
    props.onClick()
    press(props, 'Enter')
    press(props, ' ')
    expect(onOpen).toHaveBeenCalledTimes(3)
  })

  it('ignores other keys and keys pressed inside the row', () => {
    const onOpen = jest.fn()
    const props = clickableRow(onOpen)
    press(props, 'a')
    press(props, 'Enter', false)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('is focusable', () => {
    expect(clickableRow(jest.fn()).tabIndex).toBe(0)
  })
})
