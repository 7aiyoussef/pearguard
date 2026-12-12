import React, { useState, useEffect } from 'react';
import { useTheme } from '../theme.js';
import Icon from '../icons.js';
import Button from './primitives/Button.jsx';
import Modal from './primitives/Modal.jsx';

export default function AdvancedTab({ child, onUnpair }) {
  const { colors, spacing, typography, radius } = useTheme();
  const [confirmRemove, setConfirmRemove] = useState(false);

  async function handleRemove() {
    window.callBare('haptic:tap');
    setConfirmRemove(false);
    await window.callBare('child:unpair', { childPublicKey: child.publicKey });
    onUnpair?.();
  }

  // Rule sets kept from children that were unpaired. A child rotates its
  // identity when it is unpaired, so it comes back as a new device and its old
  // rules cannot be matched to it automatically: the parent picks.
  const [archives, setArchives] = useState([]);
  const [restoring, setRestoring] = useState(null);
  const [restoreNote, setRestoreNote] = useState(null);

  useEffect(() => {
    window.callBare('rules:archives')
      .then((r) => setArchives((r && r.archives) || []))
      .catch(() => {});
  }, [child.publicKey]);

  async function restoreArchive(a) {
    setRestoring(a.key);
    setRestoreNote(null);
    try {
      const res = await window.callBare('rules:restoreArchive', { archiveKey: a.key, targetChildPubKey: child.publicKey });
      setRestoreNote(res && res.ok
        ? `استُعيدت قواعد ${a.displayName} على ${res.appCount} تطبيق في هذا الهاتف.`
        : 'هذه القواعد لم تعد متوفرة.');
    } catch {
      setRestoreNote('تعذّرت استعادة هذه القواعد.');
    } finally {
      setRestoring(null);
    }
  }

  return (
    <div style={{ padding: `${spacing.base}px`, display: 'flex', flexDirection: 'column', gap: `${spacing.lg}px` }}>
      {archives.length > 0 && (
        <Section title="استعادة قواعد محفوظة" colors={colors} spacing={spacing} typography={typography} radius={radius}>
          <p style={{ ...typography.body, color: colors.text.muted, margin: 0, marginBottom: `${spacing.md}px`, textAlign: 'center' }}>
            قواعد محفوظة من هاتف ألغيت اقترانه. تُطبَّق فقط على التطبيقات المثبّتة في هاتف {child.displayName}.
          </p>
          {archives.map((a) => (
            <div key={a.key} style={{
              display: 'flex', alignItems: 'center', gap: `${spacing.sm}px`,
              padding: `${spacing.sm}px 0`, borderTop: `1px solid ${colors.divider}`,
            }}>
              <div style={{ flex: 1 }}>
                <div style={{ ...typography.body, color: colors.text.primary }}>{a.displayName}</div>
                <div style={{ ...typography.caption, color: colors.text.muted }}>
                  {a.appCount} تطبيق
                  {a.scheduleCount > 0 ? `، ${a.scheduleCount} جدول` : ''}
                  {a.hasScreenTimeLimit ? '، حد وقت الشاشة' : ''}
                  {a.archivedAt ? ` \u00b7 أُلغي الاقتران ${new Date(a.archivedAt).toLocaleDateString('ar')}` : ''}
                </div>
              </div>
              <Button
                variant="secondary"
                disabled={restoring === a.key}
                onClick={() => { window.callBare('haptic:tap'); restoreArchive(a); }}
              >
                {restoring === a.key ? 'جارٍ الاستعادة...' : 'استعادة'}
              </Button>
            </div>
          ))}
          {restoreNote && (
            <p role="status" style={{ ...typography.caption, color: colors.text.secondary, marginBottom: 0, textAlign: 'center' }}>
              {restoreNote}
            </p>
          )}
        </Section>
      )}

      <Section title="إزالة الطفل" colors={colors} spacing={spacing} typography={typography} radius={radius}>
        <p style={{ ...typography.body, color: colors.text.muted, margin: 0, marginBottom: `${spacing.md}px`, textAlign: 'center' }}>
          إزالة {child.displayName} تلغي اقتران هاتفه، وستحتاج إلى اقتران جديد للتحكم فيه مرة أخرى.
          تُحفظ قواعده، فيمكنك إعادتها لاحقًا.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <Button variant="danger" icon="Trash" onClick={() => { window.callBare('haptic:tap'); setConfirmRemove(true); }}>
            إلغاء اقتران {child.displayName}
          </Button>
        </div>
      </Section>

      <Modal
        visible={confirmRemove}
        onClose={() => setConfirmRemove(false)}
        title={`إلغاء الاقتران مع ${child.displayName}؟`}
        footer={<>
          <Button variant="secondary" onClick={() => { window.callBare('haptic:tap'); setConfirmRemove(false); }} style={{ flex: 1 }}>إلغاء</Button>
          <Button variant="danger" icon="Trash" onClick={handleRemove} style={{ flex: 1 }}>إلغاء الاقتران</Button>
        </>}
      >
        سيُزال {child.displayName} من الرئيسية، وستحتاج إلى اقتران جديد للتحكم في هذا الهاتف.
      </Modal>

    </div>
  );
}

function Section({ title, colors, spacing, typography, radius, children }) {
  return (
    <div style={{
      backgroundColor: colors.surface.elevated,
      borderRadius: `${radius.lg}px`,
      padding: `${spacing.base}px`,
    }}>
      <div style={{ ...typography.subheading, color: colors.text.primary, fontWeight: 600, marginBottom: `${spacing.sm}px`, textAlign: 'center' }}>
        {title}
      </div>
      {children}
    </div>
  );
}
