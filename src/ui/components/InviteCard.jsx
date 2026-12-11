import React, { useEffect, useState, useRef } from 'react';
import { useTheme } from '../theme.js';
import Icon from '../icons.js';
import Button from './primitives/Button.jsx';
import QRCode from 'qrcode';

// Family Control: one pairing method. The parent shows a QR code (or shares the
// same link) and the child scans it. The code works once, for 10 minutes.
export default function InviteCard({ onConnected, onDismiss }) {
  const { colors, typography, spacing, radius, shadow } = useTheme();
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState(null);
  const [expired, setExpired] = useState(false);
  const [sharing, setSharing] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    const unsub = window.onBareEvent('child:connected', (data) => onConnected(data));
    return unsub;
  }, [onConnected]);

  function generate() {
    setError(null);
    setExpired(false);
    setInvite(null);
    window.callBare('invite:generate')
      .then(setInvite)
      .catch(() => setError('Could not create a code. Please try again.'));
  }

  useEffect(() => { generate(); }, []);

  // The code stops working after its expiry; say so instead of showing a dead QR.
  useEffect(() => {
    if (!invite?.expiresAt) return undefined;
    const t = setTimeout(() => setExpired(true), Math.max(0, invite.expiresAt - Date.now()));
    return () => clearTimeout(t);
  }, [invite]);

  useEffect(() => {
    if (invite?.inviteLink && !expired && canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, invite.inviteLink, {
        width: 200, margin: 2, color: { dark: '#000000', light: '#ffffff' },
      }).catch(console.error);
    }
  }, [invite, expired]);

  async function handleShare() {
    if (sharing || !invite?.inviteLink) return;
    window.callBare('haptic:tap');
    setSharing(true);
    try {
      await window.callBare('share:text', {
        text: `Open this link on the child's phone to pair (valid 10 minutes, once):\n\n${invite.inviteLink}`,
      });
    } catch {
      // share sheet dismissed
    } finally {
      setSharing(false);
    }
  }

  const cardStyle = {
    position: 'relative',
    backgroundColor: colors.surface.card,
    border: `1px solid ${colors.border}`,
    borderRadius: `${radius.lg}px`,
    padding: `${spacing.base}px`,
    marginBottom: `${spacing.md}px`,
    boxShadow: shadow,
  };
  const caption = { ...typography.caption, color: colors.text.secondary, margin: 0, textAlign: 'center' };

  return (
    <div style={cardStyle}>
      <h3 style={{ ...typography.subheading, color: colors.text.primary, fontWeight: '600', margin: 0, marginBottom: `${spacing.sm}px`, textAlign: 'center' }}>
        Add a Child Device
      </h3>
      <button
        onClick={onDismiss}
        style={{
          position: 'absolute', top: `${spacing.base}px`, right: `${spacing.base}px`,
          background: 'none', border: 'none', cursor: 'pointer', padding: `${spacing.xs}px`,
          display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}
        aria-label="Dismiss invite"
      >
        <Icon name="X" size={20} color={colors.text.muted} />
      </button>

      {error && (
        <>
          <p style={{ ...caption, color: colors.error, marginBottom: `${spacing.md}px` }}>{error}</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Button onClick={generate}>Try Again</Button></div>
        </>
      )}

      {!error && expired && (
        <>
          <p style={{ ...caption, marginBottom: `${spacing.md}px` }}>This code has expired.</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}><Button icon="QrCode" onClick={generate}>New Code</Button></div>
        </>
      )}

      {!error && !expired && !invite && <p style={caption}>Creating code...</p>}

      {!error && !expired && invite && (
        <>
          <p style={{ ...caption, marginBottom: `${spacing.base}px` }}>
            On the child's phone, open the app and scan this code. It works once, for 10 minutes.
          </p>
          <div style={{
            display: 'flex', justifyContent: 'center', marginBottom: `${spacing.base}px`,
            padding: `${spacing.md}px`, backgroundColor: '#ffffff', borderRadius: `${radius.md}px`,
          }}>
            <canvas ref={canvasRef} />
          </div>
          <p style={{ ...caption, color: colors.text.muted, fontStyle: 'italic', marginBottom: `${spacing.sm}px` }}>
            Waiting for the child to connect...
          </p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <button
              onClick={handleShare}
              disabled={sharing}
              style={{ background: 'none', border: 'none', color: colors.primary, fontSize: '13px', cursor: 'pointer', padding: 0 }}
            >
              No camera? Share the link instead
            </button>
          </div>
        </>
      )}
    </div>
  );
}
