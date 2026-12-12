import React, { useState, useEffect, useCallback, useRef } from 'react';
import Dashboard from './Dashboard.jsx';
import Settings from './Settings.jsx';
import AboutTab from './AboutTab.jsx';
import TabBar from './TabBar.jsx';
import BatteryBanner from './BatteryBanner.jsx';
import Button from './primitives/Button.jsx';
import Input from './primitives/Input.jsx';
import Icon from '../icons.js';
import { useTheme } from '../theme.js';
import { validatePin, MAX_PIN_LENGTH } from '../../pin-rules.js';
import { TourProvider, useTour } from './Tour.jsx';
import { PARENT_TOUR_SLIDES, PARENT_TOUR_AFTER_PAIR_SLIDES } from './parentTourSlides.js';

const TWO_WEEKS = 14 * 24 * 60 * 60 * 1000;


const TABS = [
  { key: 'dashboard', label: 'الرئيسية', icon: 'House', Component: Dashboard },
  { key: 'settings', label: 'الإعدادات', icon: 'GearSix', Component: Settings },
  { key: 'about', label: 'حول', icon: 'Info', Component: AboutTab },
];
// Family Control: About is opened from Settings, not from the bar.
const BAR_TABS = TABS.filter((t) => t.key !== 'about');

function WelcomeCard({ onDismiss }) {
  const { colors, typography, spacing, radius } = useTheme();
  return (
    <div style={{
      position: 'fixed', inset: 0,
      backgroundColor: 'rgba(0,0,0,0.72)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: `${spacing.xl}px`, zIndex: 600,
    }}>
      <div style={{
        backgroundColor: colors.surface.card,
        border: `1px solid ${colors.border}`,
        borderRadius: `${radius.lg}px`,
        padding: `${spacing.xxl}px ${spacing.xl}px`,
        width: '100%', maxWidth: '360px',
        textAlign: 'center',
      }}>
        <Icon name="Shield" size={36} color={colors.primary} />
        <h2 style={{ ...typography.heading, color: colors.text.primary, marginTop: `${spacing.md}px`, marginBottom: `${spacing.sm}px` }}>
          مرحبًا بك في Family Control
        </h2>
        <p style={{ ...typography.body, color: colors.text.secondary, lineHeight: '1.5', marginTop: 0, marginBottom: `${spacing.xl}px` }}>
          A private parental control app that runs peer-to-peer between your device and your child's. No servers, no accounts, no data collected.
        </p>
        <p style={{ ...typography.body, color: colors.text.secondary, lineHeight: '1.5', marginTop: 0, marginBottom: `${spacing.xl}px` }}>
          اقرن هاتف طفلك الأول للبدء، وسنرشدك بعدها خطوة بخطوة.
        </p>
        <Button onClick={onDismiss} style={{ width: '100%' }}>
          فهمت
        </Button>
      </div>
    </div>
  );
}

function PinSetupOverlay({ onDone }) {
  const { colors, typography, spacing, radius } = useTheme();
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState(null);

  function handleSubmit(e) {
    e.preventDefault();
    const pinError = validatePin(pin);
    if (pinError) { setError(pinError); return; }
    if (pin !== confirmPin) { setError('الرمزان غير متطابقين.'); setConfirmPin(''); return; }
    setError(null);
    window.callBare('pin:set', { pin })
      .then(onDone)
      .catch((err) => setError(err.message || 'تعذّر حفظ الرمز. حاول مرة أخرى.'));
  }

  return (
    <div style={{
      position: 'absolute',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: colors.surface.base,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-start',
      padding: `${spacing.xl}px`,
      paddingTop: '10vh',
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch',
    }}>
      <div style={{
        backgroundColor: colors.surface.card,
        border: `1px solid ${colors.border}`,
        borderRadius: `${radius.xl}px`,
        padding: `${spacing.xxl}px`,
        width: '100%',
        maxWidth: '360px',
        marginBottom: `${spacing.xxl}px`,
      }}>
        <h2 style={{ ...typography.heading, color: colors.text.primary, marginBottom: `${spacing.sm}px`, marginTop: 0 }}>
          تعيين رمز السماح
        </h2>
        <p style={{ ...typography.caption, color: colors.text.secondary, marginBottom: `${spacing.xl}px`, marginTop: 0 }}>
          يُدخل الطفل هذا الرمز على شاشة الحظر للحصول على وصول مؤقت.
        </p>
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: `${spacing.base}px` }}>
          <Input
            label={`الرمز (من 4 إلى ${MAX_PIN_LENGTH} أرقام)`}
            value={pin}
            onChange={(e) => {
              setPin(e.target.value);
              setError(null);
            }}
            placeholder="مثال: 1234"
            inputMode="numeric"
            maxLength={MAX_PIN_LENGTH}
            aria-label="الرمز"
          />
          <Input
            id="pin-confirm-input"
            label="تأكيد الرمز"
            value={confirmPin}
            onChange={(e) => { setConfirmPin(e.target.value); setError(null); }}
            placeholder="أعد كتابة الرمز"
            inputMode="numeric"
            maxLength={MAX_PIN_LENGTH}
            aria-label="تأكيد الرمز"
          />
          {error && (
            <p style={{ ...typography.caption, color: colors.error, margin: 0 }} role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="primary" aria-label="حفظ الرمز" style={{ width: '100%', padding: `${spacing.md}px` }}>
            حفظ الرمز
          </Button>
        </form>
      </div>
    </div>
  );
}

export default function ParentApp() {
  return (
    <TourProvider>
      <ParentAppInner />
    </TourProvider>
  );
}

function ParentAppInner() {
  const { colors, typography, spacing } = useTheme();
  const [tab, setTab] = useState(() => (typeof window !== 'undefined' && window.__pearScreenshotParentTab) || 'dashboard');
  const [banner, setBanner] = useState(null);
  const [pinCheckState, setPinCheckState] = useState('loading'); // 'loading' | 'needed' | 'done'
  const [showDonation, setShowDonation] = useState(false);
  const [showWelcome, setShowWelcome] = useState(false);
  const tour = useTour();
  const tourStartedRef = useRef(false);

  // Tour navigation hook: lets slides switch top-level tab and open ChildDetail.
  useEffect(() => {
    window.__pearTourNavigate = (target) => {
      if (target === 'dashboard' || target === 'settings' || target === 'about') {
        setTab(target);
        return;
      }
      if (target.startsWith('child:')) {
        const innerTab = target.slice('child:'.length);
        setTab('dashboard');
        window.callBare('children:list')
          .then((list) => {
            const first = (list || [])[0];
            if (first && window.__pearEvent) {
              window.__pearEvent('navigate:child:alerts', { childPublicKey: first.publicKey, tab: innerTab });
            }
          })
          .catch(() => {});
      }
    };
    return () => { delete window.__pearTourNavigate; };
  }, []);

  useEffect(() => {
    function checkPin() {
      window.callBare('pin:isSet', {})
        .then(({ isSet }) => setPinCheckState(isSet ? 'done' : 'needed'))
        .catch(() => setPinCheckState('needed'));
    }
    checkPin();
    // Re-check when worklet re-initializes (e.g. returning from setup) so a PIN
    // set during the setup flow is picked up without requiring a full remount.
    return window.onBareEvent('ready', checkPin);
  }, []);

  // Show the welcome card on first launch (after PIN setup), gated by Hyperbee pref.
  useEffect(() => {
    if (pinCheckState !== 'done') return;
    window.callBare('pref:get', { key: 'onboarding:welcomeSeen' })
      .then((seen) => { if (!seen) setShowWelcome(true); })
      .catch(() => {});
  }, [pinCheckState]);

  // Listen for "replay tutorial" requests from the About tab.
  useEffect(() => {
    function onReplay() {
      tour.start(PARENT_TOUR_SLIDES, {
        onFinish: () => window.callBare('pref:set', { key: 'onboarding:tourSeen', value: true }).catch(() => {}),
      });
    }
    window.__pearReplayTour = onReplay;
    return () => { delete window.__pearReplayTour; };
  }, [tour]);

  useEffect(() => {
    if (pinCheckState !== 'done') return;
    window.callBare('donation:check')
      .then(({ createdAt, dismissed }) => {
        if (dismissed) return;
        // Family Control: no donation reminder.
        void createdAt; void TWO_WEEKS;
      })
      .catch(() => {});
  }, [pinCheckState]);

  // Listen for notification-tap navigation at this level (always mounted).
  // Ensure Dashboard tab is visible when notification deep links fire.
  // Dashboard itself listens for the events and handles child navigation.
  useEffect(() => {
    if (window.__pendingAlertsNav) setTab('dashboard');
    const unsub1 = window.onBareEvent('navigate:child:alerts', () => setTab('dashboard'));
    const unsub2 = window.onBareEvent('navigate:child:requests', () => setTab('dashboard'));
    return () => { unsub1(); unsub2(); };
  }, []);

  useEffect(() => {
    const unsub = window.onBareEvent('child:connected', (data) => {
      setBanner(`تم الاقتران مع ${data?.displayName || 'الطفل'}!`);
      setTimeout(() => {
        setBanner(null);
        setTab('dashboard');
        // Auto-start the tour after the first successful pairing, gated by Hyperbee pref.
        if (tourStartedRef.current) return;
        window.callBare('pref:get', { key: 'onboarding:tourSeen' })
          .then((seen) => {
            if (seen || tourStartedRef.current) return;
            tourStartedRef.current = true;
            tour.start(PARENT_TOUR_AFTER_PAIR_SLIDES, {
              onFinish: () => window.callBare('pref:set', { key: 'onboarding:tourSeen', value: true }).catch(() => {}),
            });
          })
          .catch(() => {});
      }, 3000);
    });
    return unsub;
  }, [tour]);

  if (pinCheckState === 'loading') {
    return null;
  }

  if (pinCheckState === 'needed') {
    return <PinSetupOverlay onDone={() => setPinCheckState('done')} />;
  }

  const active = TABS.find((t) => t.key === tab);
  const ActiveTab = active.Component;

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      height: '100vh',
      backgroundColor: colors.surface.base,
      ...typography.body,
    }}>
      <BatteryBanner />
      {banner && (
        <div style={{
          backgroundColor: `${colors.success}22`,
          color: colors.success,
          border: `1px solid ${colors.success}44`,
          padding: `${spacing.md}px ${spacing.base}px`,
          textAlign: 'center',
          ...typography.body,
          fontWeight: '500',
        }}>
          {banner}
        </div>
      )}
      <div style={{ flex: 1, overflowY: 'auto' }}>
        {tab === 'dashboard'
          ? <Dashboard />
          : <ActiveTab />}
      </div>
      <TabBar tabs={BAR_TABS} activeTab={tab === 'about' ? 'settings' : tab} onTabChange={setTab} />
      {showWelcome && (
        <WelcomeCard onDismiss={() => {
          window.callBare('pref:set', { key: 'onboarding:welcomeSeen', value: true }).catch(() => {});
          setShowWelcome(false);
        }} />
      )}
    </div>
  );
}
