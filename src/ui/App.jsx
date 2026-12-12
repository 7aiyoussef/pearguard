import { useState, useEffect } from 'react';
import { initTheme, useTheme } from './theme.js';
import ParentApp from './components/ParentApp.jsx';
import ChildApp from './components/ChildApp.jsx';

function ModeSetup({ locked }) {
  const { colors, typography } = useTheme();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', backgroundColor: colors.surface.base, padding: '24px', textAlign: 'center' }}>
      <p style={{ ...typography.body, color: locked ? colors.error : colors.text.secondary, lineHeight: 1.8 }}>{locked
        ? 'تعذّر فتح مفتاح هذا التطبيق المحمي بنظام أندرويد. القواعد السابقة ما زالت تُطبَّق على هذا الهاتف، لكن الاتصال متوقف. أعد تشغيل الهاتف، وإن استمرت المشكلة أعد تثبيت التطبيق واقترن من جديد.'
        : 'جارٍ الإعداد...'}</p>
    </div>
  );
}

export default function App() {
  const [mode, setMode] = useState(null);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const { colors } = useTheme();

  useEffect(() => {
    initTheme();
    window.callBare('identity:getMode')
      .then(({ mode: m }) => setMode(m))
      .catch(() => {});

    const unsub = window.onBareEvent('ready', () => {
      window.callBare('identity:getMode')
        .then(({ mode: m }) => setMode(m))
        .catch(() => {});
    });
    const unsubLocked = window.onBareEvent('identity:locked', () => setLocked(true));
    setReady(true);
    return () => { unsub(); unsubLocked(); };
  }, []);

  if (!ready) return null;

  return (
    <div style={{ height: '100vh', backgroundColor: colors.surface.base, color: colors.text.primary }}>
      {mode === 'parent' ? <ParentApp /> : mode === 'child' ? <ChildApp /> : <ModeSetup locked={locked} />}
    </div>
  );
}
