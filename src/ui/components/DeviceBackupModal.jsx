import React, { useState, useEffect } from 'react';
import { useTheme } from '../theme.js';
import Button from './primitives/Button.jsx';
import Modal from './primitives/Modal.jsx';

// mode: 'export' | 'import'
export default function DeviceBackupModal({ visible, mode, onClose }) {
  const { colors, spacing, typography } = useTheme();
  const [stage, setStage] = useState('idle'); // idle | working | done | error
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) { setStage('idle'); setSummary(null); setError(''); }
  }, [visible]);

  const isExport = mode === 'export';
  const title = isExport ? 'تصدير نسخة احتياطية' : 'استيراد نسخة احتياطية';

  async function handleExport() {
    window.callBare('haptic:tap');
    setStage('working'); setError('');
    try {
      const res = await window.callBare('backup:export');
      const filename = `pearguard-backup-${Date.now()}.json`;
      await window.callBare('file:save', { filename, content: res.json });
      setSummary({ peerCount: res.peerCount, policyCount: res.policyCount, bytes: res.json.length });
      setStage('done');
    } catch (e) {
      setError(String(e?.message || e));
      setStage('error');
    }
  }

  async function handleImport() {
    window.callBare('haptic:tap');
    setStage('working'); setError('');
    try {
      const picked = await window.callBare('file:pick');
      if (!picked || picked.canceled) { setStage('idle'); return; }
      const text = picked.content || '';
      if (!text.trim()) throw new Error('الملف المختار فارغ.');
      const res = await window.callBare('backup:import', { jsonString: text });
      setSummary({ paired: res.paired || [] });
      setStage('done');
    } catch (e) {
      setError(String(e?.message || e));
      setStage('error');
    }
  }

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={title}
      footer={renderFooter()}
    >
      {renderBody()}
    </Modal>
  );

  function renderBody() {
    if (stage === 'working') return <div style={{ textAlign: 'center', color: colors.text.muted }}>جارٍ العمل...</div>;
    if (stage === 'error') return <div style={{ color: colors.error, ...typography.body }}>{error}</div>;
    if (isExport) {
      if (stage === 'done' && summary) {
        return (
          <div style={{ ...typography.body, color: colors.text.primary }}>
            حُفظت النسخة ({summary.bytes.toLocaleString('ar')} بايت).
            تشمل {summary.peerCount} {summary.peerCount === 1 ? 'طفل' : 'أطفال'} و{summary.policyCount} {summary.policyCount === 1 ? 'مجموعة قواعد' : 'مجموعات قواعد'}.
            <div style={{ marginTop: `${spacing.md}px`, color: colors.warning || colors.error }}>
              ⚠️ تحتوي هذه النسخة على المفتاح السري لهويتك كوالد. عاملها ككلمة مرور: من يملك الملف يستطيع التحكم في هواتف أطفالك. احفظها في مكان آمن ومشفّر، لا في البريد أو المحادثات.
            </div>
          </div>
        );
      }
      return (
        <div style={{ ...typography.body, color: colors.text.primary }}>
          تُصدِّر كل بيانات الوالد: الهوية والملف والإعدادات والأطفال وكل القواعد.
          <div style={{ marginTop: `${spacing.md}px`, color: colors.warning || colors.error }}>
            ⚠️ تحتوي على مفتاحك السري. احفظها بأمان.
          </div>
        </div>
      );
    }
    // Import
    if (stage === 'done' && summary) {
      return (
        <div style={{ ...typography.body, color: colors.text.primary }}>
          تم الاستيراد. استُعيد {summary.paired.length} {summary.paired.length === 1 ? 'طفل' : 'أطفال'}.
          <div style={{ marginTop: `${spacing.md}px`, color: colors.text.muted }}>
            أغلق التطبيق وافتحه من جديد لإعادة الاتصال. سيظهر الأطفال عند اتصال هواتفهم.
          </div>
        </div>
      );
    }
    return (
      <div style={{ ...typography.body, color: colors.text.primary }}>
        اختر ملف النسخة الاحتياطية. سيستبدل هوية هذا الهاتف وقائمة الأطفال والقواعد.
        <div style={{ marginTop: `${spacing.md}px`, color: colors.warning || colors.error }}>
          يعمل فقط على تثبيت جديد. إذا سبق إعداد هذا الهاتف، امسح بيانات التطبيق أولًا.
        </div>
      </div>
    );
  }

  function renderFooter() {
    if (stage === 'working') return null;
    if (stage === 'done') return <Button onClick={onClose} style={{ flex: 1 }}>تم</Button>;
    if (isExport) {
      return (
        <>
          <Button variant="secondary" onClick={() => { window.callBare('haptic:tap'); onClose(); }} style={{ flex: 1 }}>إلغاء</Button>
          <Button icon="Export" onClick={handleExport} style={{ flex: 1 }}>حفظ النسخة</Button>
        </>
      );
    }
    return (
      <>
        <Button variant="secondary" onClick={() => { window.callBare('haptic:tap'); onClose(); }} style={{ flex: 1 }}>إلغاء</Button>
        <Button icon="DownloadSimple" onClick={handleImport} style={{ flex: 1 }}>استيراد النسخة</Button>
      </>
    );
  }
}
