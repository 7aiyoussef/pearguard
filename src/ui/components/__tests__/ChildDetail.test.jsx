import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import ChildDetail from '../ChildDetail.jsx';

// Mock all child-specific tabs
jest.mock('../UsageTab.jsx', () => ({ childPublicKey }) => <div>Usage content {childPublicKey}</div>);
jest.mock('../AppsTab.jsx', () => ({ childPublicKey }) => <div>Apps content</div>);
jest.mock('../ActivityTab.jsx', () => ({ childPublicKey }) => <div>Activity content</div>);
jest.mock('../AdvancedTab.jsx', () => ({ child }) => <div>Advanced content</div>);

const MOCK_CHILD = { publicKey: 'pk-alice', displayName: 'Alice' };

beforeEach(() => {
  window.callBare = jest.fn().mockResolvedValue(undefined);
  window.onBareEvent = jest.fn().mockReturnValue(() => {});
});

// Tabs are plain <button>s whose accessible name is the label text.
function getTab(label) {
  return screen.getByRole('button', { name: new RegExp(`^${label}$`) });
}

test('renders child display name in header', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  expect(screen.getByText('Alice')).toBeInTheDocument();
});

test('renders the four Family Control tabs and no Rules tab', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  ['التطبيقات', 'الاستخدام', 'التنبيهات', 'الإعدادات'].forEach((label) => {
    expect(getTab(label)).toBeInTheDocument();
  });
  expect(screen.queryByRole('button', { name: /^Rules$/ })).not.toBeInTheDocument();
});

test('Apps tab is active by default', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  expect(screen.getByText('Apps content')).toBeInTheDocument();
});

test('clicking Usage tab shows Usage content with the child key', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  fireEvent.click(getTab('الاستخدام'));
  expect(screen.getByText('Usage content pk-alice')).toBeInTheDocument();
});

test('clicking Alerts tab shows the alerts list', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  fireEvent.click(getTab('التنبيهات'));
  expect(screen.getByText('Activity content')).toBeInTheDocument();
});

test('clicking Settings tab shows the child settings', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  fireEvent.click(getTab('الإعدادات'));
  expect(screen.getByText('Advanced content')).toBeInTheDocument();
});

test('back button calls onBack', () => {
  const onBack = jest.fn();
  render(<ChildDetail child={MOCK_CHILD} onBack={onBack} />);
  // The back button is the first button in the header (icon-only, before the lock button).
  const backButton = screen.getAllByRole('button')[0];
  fireEvent.click(backButton);
  expect(onBack).toHaveBeenCalledTimes(1);
});

test('active tab is bold while others are not', () => {
  render(<ChildDetail child={MOCK_CHILD} onBack={() => {}} />);
  expect(getTab('التطبيقات')).toHaveStyle({ fontWeight: '600' });
  expect(getTab('الاستخدام')).toHaveStyle({ fontWeight: '400' });

  fireEvent.click(getTab('الاستخدام'));
  expect(getTab('الاستخدام')).toHaveStyle({ fontWeight: '600' });
  expect(getTab('التطبيقات')).toHaveStyle({ fontWeight: '400' });
});
