import { StrictMode } from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'

import { TodoistPanel } from '../features/todo-preview/TodoistPanel'
import { todoistApi } from '../services/api'
import type { TodoistOverview } from '../types/api'

afterEach(() => vi.restoreAllMocks())

const initial: TodoistOverview = {
  enabled: true,
  connected: false,
  writable: false,
  project: null,
  tasks: [],
  unavailable: false,
}

test('the callback runs once, sharing is explicit and only owned tasks can be completed', async () => {
  const user = userEvent.setup()
  let data = initial
  vi.spyOn(todoistApi, 'overview').mockImplementation(() => Promise.resolve(data))
  const finish = vi.spyOn(todoistApi, 'finish').mockImplementation(() => {
    data = { ...data, connected: true, writable: true }
    return Promise.resolve(undefined)
  })
  vi.spyOn(todoistApi, 'projects').mockResolvedValue([{ id: 'home', name: 'Küche' }])
  const share = vi.spyOn(todoistApi, 'share').mockImplementation(() => {
    data = {
      ...data,
      project: 'Küche',
      tasks: [
        { id: 'a', title: 'Kuchen backen', owner: 'Jessica', editable: true },
        { id: 'b', title: 'Staubsaugen', owner: 'Max', editable: false },
      ],
    }
    return Promise.resolve(undefined)
  })
  const create = vi.spyOn(todoistApi, 'create').mockResolvedValue(undefined)
  const close = vi.spyOn(todoistApi, 'close').mockResolvedValue(undefined)
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/settings/tasks?code=example&state=state']}>
        <TodoistPanel />
      </MemoryRouter>
    </StrictMode>,
  )
  const select = await screen.findByRole('combobox')
  expect(finish).toHaveBeenCalledOnce()
  expect(finish).toHaveBeenCalledWith('example', 'state')
  await user.selectOptions(select, 'home')
  expect(share).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Offene Aufgaben freigeben' }))
  expect(share).toHaveBeenCalledWith('home')
  expect(await screen.findByText('Staubsaugen')).toBeVisible()
  expect(screen.queryByRole('button', { name: /erledigen: Staubsaugen/ })).not.toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: /erledigen: Kuchen backen/ }))
  expect(close).toHaveBeenCalledWith('a')
  await user.type(screen.getByLabelText('Neue Todoist-Aufgabe'), 'Garten')
  await user.click(screen.getByRole('button', { name: 'In Todoist speichern' }))
  await waitFor(() => expect(create).toHaveBeenCalledWith('Garten'))
})

test('read-only access shows the shared project without an add form', async () => {
  vi.spyOn(todoistApi, 'overview').mockResolvedValue({
    ...initial,
    connected: true,
    project: 'Familie',
  })
  render(
    <MemoryRouter>
      <TodoistPanel />
    </MemoryRouter>,
  )
  expect(await screen.findByText(/Nur Lesezugriff/)).toBeVisible()
  expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
})
