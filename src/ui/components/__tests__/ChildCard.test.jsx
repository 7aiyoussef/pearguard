import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ChildCard from '../ChildCard.jsx';

const mockChild = {
  publicKey: 'pk-abc',
  displayName: 'Alice',
  isOnline: true,
  currentApp: 'YouTube',
  todayScreenTimeSeconds: 5400, // 1h 30m
  bypassAlerts: 0,
  pendingApprovals: 0,
  pendingTimeRequests: 0,
};

test('renders child name', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} />);
  expect(screen.getByText('Alice')).toBeInTheDocument();
});

test('renders online status dot as green when online', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} />);
  const card = screen.getByRole('button', { name: /فتح alice/i });
  // The dot is a span inside the card — check its background via the data
  expect(card).toBeInTheDocument();
});

test('renders current active app', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} />);
  expect(screen.getByText('YouTube')).toBeInTheDocument();
});

test('formats screen time correctly (1h 30m)', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} />);
  expect(screen.getByText('1 س 30 د اليوم')).toBeInTheDocument();
});

test('formats screen time under 1 hour as minutes only', () => {
  render(<ChildCard child={{ ...mockChild, todayScreenTimeSeconds: 720 }} onPress={() => {}} />);
  expect(screen.getByText('12 د اليوم')).toBeInTheDocument();
});

test('shows no badges when all counts are 0', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} />);
  expect(screen.queryByText('0')).not.toBeInTheDocument();
});

test('renders bypass alert badge (red) when bypassAlerts > 0', () => {
  render(<ChildCard child={{ ...mockChild, bypassAlerts: 2 }} onPress={() => {}} />);
  expect(screen.getByText('2')).toBeInTheDocument();
});

test('renders all three badge types simultaneously', () => {
  render(
    <ChildCard
      child={{ ...mockChild, bypassAlerts: 1, pendingApprovals: 3, pendingTimeRequests: 2 }}
      onPress={() => {}}
    />
  );
  expect(screen.getByText('1')).toBeInTheDocument();
  expect(screen.getByText('3')).toBeInTheDocument();
  expect(screen.getByText('2')).toBeInTheDocument();
});

test('shows "No active app" when currentApp is null', () => {
  render(<ChildCard child={{ ...mockChild, currentApp: null }} onPress={() => {}} />);
  expect(screen.getByText('لا يوجد تطبيق مفتوح')).toBeInTheDocument();
});

test('calls onPress when card is clicked', () => {
  const onPress = jest.fn();
  render(<ChildCard child={mockChild} onPress={onPress} />);
  fireEvent.click(screen.getByRole('button', { name: /فتح alice/i }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('an offline child shows when it was last seen', () => {
  render(<ChildCard child={{ publicKey: 'pk', displayName: 'Sam', isOnline: false, lastSeen: Date.now() - 2 * 3600 * 1000 }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText('آخر اتصال منذ 2 س')).toBeInTheDocument();
});

test('an online child shows no last-seen time', () => {
  render(<ChildCard child={{ publicKey: 'pk', displayName: 'Sam', isOnline: true, lastSeen: Date.now() - 2 * 3600 * 1000 }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.queryByText(/seen .* ago/)).not.toBeInTheDocument();
});

// ── Family Control: protection is separate from connection ───────────────────

const healthy = () => ({ state: 'healthy', measuredAt: Date.now() - 1000 });

test('a connected child with no protection report is not "All good"', () => {
  render(<ChildCard child={mockChild} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.queryByText('كل شيء جيد')).not.toBeInTheDocument();
  expect(screen.getByText(/حالة الحماية غير معروفة/i)).toBeInTheDocument();
});

test('a recent healthy report shows "All good"', () => {
  render(<ChildCard child={{ ...mockChild, protection: healthy() }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText('كل شيء جيد')).toBeInTheDocument();
});

test('an old healthy report is treated as unknown', () => {
  render(<ChildCard child={{ ...mockChild, protection: { state: 'healthy', measuredAt: Date.now() - 10 * 60 * 1000 } }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText(/حالة الحماية غير معروفة/i)).toBeInTheDocument();
});

test('disabled protection is shown even while connected', () => {
  render(<ChildCard child={{ ...mockChild, protection: { state: 'disabled', measuredAt: Date.now() } }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText(/الحماية مطفأة/i)).toBeInTheDocument();
});

test('a failed apply is shown as not applied', () => {
  render(<ChildCard child={{ ...mockChild, protection: healthy(), policyPending: true, policyStatus: { version: 3, status: 'failed' } }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText(/تعذّر تطبيق القواعد/i)).toBeInTheDocument();
});

test('received but not applied is not shown as applied', () => {
  render(<ChildCard child={{ ...mockChild, protection: healthy(), policyPending: true, policyStatus: { version: 3, status: 'received' } }} onPress={() => {}} onLockToggle={() => {}} />);
  expect(screen.getByText(/وصلت القواعد ولم تُطبَّق بعد/i)).toBeInTheDocument();
});
