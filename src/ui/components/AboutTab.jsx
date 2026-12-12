import React, { useState } from 'react';
import { useTheme } from '../theme.js';
import Button from './primitives/Button.jsx';
import Collapsible from './primitives/Collapsible.jsx';
import Icon from '../icons.js';

// Family Control: short About page. No donation or sharing prompts. Keeps the
// credit and licence notice for PearGuard (MIT), on which this app is built.
export default function AboutTab() {
  const { colors, typography, spacing, radius } = useTheme();
  const [howOpen, setHowOpen] = useState(true);
  const [limitsOpen, setLimitsOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const [creditOpen, setCreditOpen] = useState(false);

  const bodyStyle = { fontSize: '13px', color: colors.text.muted, lineHeight: '1.8', marginBottom: `${spacing.md}px`, marginTop: 0 };
  const collapsibleProps = { colors, spacing, radius };

  return (
    <div style={{ padding: `${spacing.base}px`, overflowY: 'auto', flex: 1 }}>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: `${spacing.xs}px`, marginBottom: `${spacing.lg}px` }}>
        <div style={{ ...typography.heading, fontWeight: '600', color: colors.text.primary }}>Family Control</div>
        <div style={{ fontSize: '12px', color: colors.text.muted }}>تحكّم بسيط في تطبيقات هاتف طفلك</div>
      </div>

      <Collapsible title="كيف يعمل" icon="Info" open={howOpen} onToggle={() => setHowOpen(v => !v)} maxHeight="260px" {...collapsibleProps}>
        <p style={bodyStyle}>
          يتصل هاتفك بهاتف طفلك مباشرة، دون خوادم ولا حسابات ولا اشتراكات. القواعد
          والاستخدام والطلبات تبقى بين الهاتفين فقط. هاتف الطفل يطبّق آخر قواعد وصلته
          حتى دون إنترنت.
        </p>
      </Collapsible>

      <Collapsible title="حدود يجب معرفتها" icon="Warning" open={limitsOpen} onToggle={() => setLimitsOpen(v => !v)} maxHeight="260px" {...collapsibleProps}>
        <p style={bodyStyle}>
          الحماية تعتمد على صلاحية «تسهيلات الاستخدام» في أندرويد. يستطيع طفل متمكّن
          إطفاءها أو حذف التطبيق، وعندها يصلك تنبيه، لكن التطبيق لا يستطيع منع ذلك
          تمامًا. التغييرات تصل عندما يكون الهاتفان متصلين بالإنترنت.
        </p>
      </Collapsible>

      <Collapsible title="الجولة التعريفية" icon="BookOpen" open={tutorialOpen} onToggle={() => setTutorialOpen(v => !v)} maxHeight="200px" {...collapsibleProps}>
        <p style={bodyStyle}>أعد مشاهدة الجولة التي تشرح الشاشات الرئيسية.</p>
        <Button variant="accent" onClick={() => { window.callBare('haptic:tap'); window.__pearReplayTour?.(); }} style={{ width: '100%' }}>
          <Icon name="BookOpen" size={16} color="#000000" /> إعادة الجولة
        </Button>
      </Collapsible>

      <Collapsible title="شكر وترخيص" icon="Info" open={creditOpen} onToggle={() => setCreditOpen(v => !v)} maxHeight="200px" {...collapsibleProps}>
        <p style={bodyStyle}>
          مبني على PearGuard من PeerLoom LLC، وهو برنامج مفتوح المصدر بترخيص MIT.
        </p>
      </Collapsible>
    </div>
  );
}
