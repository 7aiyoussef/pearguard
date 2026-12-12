import React from 'react';
import { render, screen, act } from '@testing-library/react';
import InviteCard from '../InviteCard.jsx';

jest.mock('qrcode', () => ({ toCanvas: jest.fn(() => Promise.resolve()) }));

let connectedCb;

beforeEach(() => {
  jest.useFakeTimers();
  connectedCb = null;
  window.onBareEvent = jest.fn((evt, cb) => {
    if (evt === 'child:connected') connectedCb = cb;
    return () => {};
  });
});

afterEach(() => {
  jest.runOnlyPendingTimers();
  jest.useRealTimers();
});

async function renderWith(invite) {
  window.callBare = jest.fn((method) => method === 'invite:generate' ? Promise.resolve(invite) : Promise.resolve());
  render(<InviteCard onConnected={jest.fn()} onDismiss={jest.fn()} />);
  await act(async () => { await Promise.resolve(); });
}

test('shows the parent QR code straight away, with no method picker', async () => {
  await renderWith({ inviteLink: 'pear://pearguard/join?t=x', expiresAt: Date.now() + 600000 });
  expect(window.callBare).toHaveBeenCalledWith('invite:generate');
  expect(screen.getByText(/امسح هذا الرمز/i)).toBeInTheDocument();
  expect(screen.queryByText(/Scan QR Code/i)).not.toBeInTheDocument();
});

test('an expired code is replaced by a New Code button', async () => {
  await renderWith({ inviteLink: 'pear://pearguard/join?t=x', expiresAt: Date.now() + 1000 });
  await act(async () => { jest.advanceTimersByTime(1500); });
  expect(screen.getByText(/انتهت صلاحية/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /رمز جديد/i })).toBeInTheDocument();
});

test('a child:connected event invokes onConnected', async () => {
  const onConnected = jest.fn();
  window.callBare = jest.fn().mockResolvedValue(undefined);
  render(<InviteCard onConnected={onConnected} onDismiss={jest.fn()} />);
  act(() => connectedCb({ publicKey: 'child-1' }));
  expect(onConnected).toHaveBeenCalledWith({ publicKey: 'child-1' });
});
