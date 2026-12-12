import React from 'react'
import { render, screen, waitFor } from '@testing-library/react'
import ChildHome from '../ChildHome.jsx'

let bareEventHandlers
beforeEach(() => {
  bareEventHandlers = {}
  window.onBareEvent = jest.fn((event, handler) => {
    if (!bareEventHandlers[event]) bareEventHandlers[event] = []
    bareEventHandlers[event].push(handler)
    return () => {
      bareEventHandlers[event] = bareEventHandlers[event].filter((h) => h !== handler)
    }
  })
  window.callBare = jest.fn().mockResolvedValue({
    blockedCount: 0,
    pendingCount: 0,
    pendingRequests: 0,
    activeOverrides: [],
    hasPolicy: true,
    locked: false,
    parentName: null,
    childName: null,
  })
})

test('renders "Loading..." initially', () => {
  render(<ChildHome />)
  expect(screen.getByText('جارٍ التحميل...')).toBeInTheDocument()
})

test('shows greeting after data loads', async () => {
  window.callBare.mockResolvedValue({
    blockedCount: 2,
    pendingCount: 1,
    pendingRequests: 3,
    activeOverrides: [],
    hasPolicy: true,
    locked: false,
    parentName: null,
    childName: 'Alex',
  })
  render(<ChildHome />)
  await waitFor(() => {
    expect(screen.getByText('مرحبًا يا Alex')).toBeInTheDocument()
  })
  // Family Control: the request count sits on the single "my requests" button.
  expect(screen.getByText('طلباتي (3)')).toBeInTheDocument()
})

test('shows LockOverlay when locked', async () => {
  window.callBare.mockResolvedValue({
    blockedCount: 0,
    pendingCount: 0,
    pendingRequests: 0,
    activeOverrides: [],
    hasPolicy: true,
    locked: true,
    parentName: 'Mom',
    childName: 'Alex',
  })
  render(<ChildHome />)
  await waitFor(() => {
    expect(screen.getByText(/الهاتف مقفل من Mom/)).toBeInTheDocument()
  })
})

test('subscribes to bare events', async () => {
  render(<ChildHome />)
  await waitFor(() => {
    expect(window.onBareEvent).toHaveBeenCalledWith('policy:updated', expect.any(Function))
    expect(window.onBareEvent).toHaveBeenCalledWith('override:granted', expect.any(Function))
    expect(window.onBareEvent).toHaveBeenCalledWith('request:updated', expect.any(Function))
    expect(window.onBareEvent).toHaveBeenCalledWith('request:submitted', expect.any(Function))
  })
})

test('shows connection and protection separately', async () => {
  window.callBare.mockResolvedValue({
    blockedCount: 0, pendingCount: 0, pendingRequests: 0, activeOverrides: [],
    hasPolicy: true, locked: false, parentName: 'Mom', childName: 'Alex',
    parentOnline: true, protection: 'disabled',
  })
  render(<ChildHome />)
  expect(await screen.findByText('متصل بـMom')).toBeInTheDocument()
  expect(screen.getByText('الحماية مطفأة')).toBeInTheDocument()
})

test('offline and unknown are said plainly, never as protected', async () => {
  window.callBare.mockResolvedValue({
    blockedCount: 0, pendingCount: 0, pendingRequests: 0, activeOverrides: [],
    hasPolicy: true, locked: false, parentName: 'Mom', childName: 'Alex',
    parentOnline: false,
  })
  render(<ChildHome />)
  expect(await screen.findByText('غير متصل بـMom الآن')).toBeInTheDocument()
  expect(screen.getByText('حالة الحماية غير معروفة')).toBeInTheDocument()
  expect(screen.queryByText('الحماية تعمل')).not.toBeInTheDocument()
})
