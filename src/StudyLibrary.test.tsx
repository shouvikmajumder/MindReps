import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { StudyLibrary } from './StudyLibrary'
import { checkFiles } from './materials'

const api = vi.hoisted(() => ({
  list: vi.fn(), save: vi.fn(), upload: vi.fn(), remove: vi.fn(),
}))
vi.mock('./materials', async importOriginal => ({
  ...await importOriginal<typeof import('./materials')>(), materials: () => api,
}))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

it('checks the combined limits of existing files and new files', () => {
  const file = new File(['Rome'], 'history.txt')
  expect(checkFiles([file], 9, 99999996)).toBeUndefined()
  expect(checkFiles([file], 10, 0)).toMatch(/10 files/)
  expect(checkFiles([file], 1, 99999999)).toMatch(/100 MB/)
  expect(checkFiles([new File([], 'empty.txt')], 0, 0)).toMatch(/nonempty/)
})

it('supports dropping files and removing individual selections', async () => {
  api.list.mockResolvedValue([])
  const user = userEvent.setup()
  render(<StudyLibrary userId="owner" />)
  const input = screen.getByLabelText('Attach files')
  const drop = (name: string) => fireEvent.drop(input, {
    dataTransfer: { files: [new File(['text'], name)] },
  })
  drop('bad.exe')
  expect(await screen.findByRole('alert')).toHaveTextContent('PDF')
  drop('one.pdf')
  await user.type(screen.getByLabelText('Study set name'), 'Roman History')
  expect(screen.getByText('Create study set')).toBeEnabled()
  await user.click(screen.getByLabelText('Remove one.pdf'))
  expect(screen.getByText('Create study set')).toBeDisabled()
})

it('retries only the interrupted attachment with the same ID', async () => {
  api.list.mockResolvedValue([])
  api.save.mockResolvedValue({ id: 'saved' })
  api.upload.mockResolvedValueOnce({id: 'first', original_filename: 'one.txt', file_size: 4})
    .mockRejectedValueOnce(new Error('Interrupted'))
    .mockResolvedValueOnce({id: 'second'})
  const user = userEvent.setup()
  render(<StudyLibrary userId="owner" />)
  await user.type(screen.getByLabelText('Study set name'), 'History')
  await user.type(screen.getByLabelText(/What would/), 'Chapter 4')
  await user.upload(screen.getByLabelText('Attach files'),
    ['one.txt', 'two.txt'].map(name => new File(['Rome'], name)))
  await user.click(screen.getByText('Create study set'))
  expect(await screen.findByRole('alert')).toHaveTextContent('Interrupted')
  await user.click(screen.getByText('Save changes'))
  await screen.findByText('Create study set')
  expect(api.save).toHaveBeenLastCalledWith('saved', 'History', 'Chapter 4')
  expect(api.upload).toHaveBeenCalledTimes(3)
  expect(api.upload.mock.calls[2][1].id).toBe(api.upload.mock.calls[1][1].id)
})
