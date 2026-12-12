// Turns a bypass/enforcement-offline `reason` into the text the PARENT sees.
//
// Every reason used to render the same Android-specific sentence ("<child> turned
// off the PearGuard Accessibility Service"), no matter what actually happened or
// which platform the child was on. That's wrong in two directions:
//
//   - It's factually incorrect for a desktop child (there is no Accessibility
//     Service on Windows or Linux).
//   - Worse, it ACCUSES. Some reasons are not the child's doing at all — an
//     unsupported Wayland compositor means PearGuard simply cannot enforce on
//     that machine. Telling a parent their kid "turned off" protection when the
//     app never worked there invites a punishment for something the child didn't
//     do. Reasons that are the app's limitation must read as the app's problem.
//
// The parent still needs to know enforcement is off in every case — that's the
// whole point of the alert — but the wording has to match the cause.

// Reasons that mean "PearGuard cannot enforce here", NOT "the child defeated it".
// Kept exported so the UI can style/prioritise them differently from real tampering.
const NON_TAMPER_REASONS = new Set([
  'linux:unsupported-compositor',
  'linux:extension-not-loaded',
  'linux:extension-out-of-date',
  'linux:extension-error',
  'linux:extension-missing',
  'desktop:enforcement-init-failed',
  'desktop:foreground-monitor-stalled',
])

// Delegate to describeBypassReason so there is exactly ONE definition of what
// counts as tampering. Deriving it from the Set instead would silently disagree
// with the wording for any reason not listed there (e.g. an unknown one, which
// the switch deliberately treats as "not the child's fault").
function isTamperReason(reason) {
  return describeBypassReason(reason, 'x').tamper
}

/**
 * @param {string} reason  as sent by the child (bypass:detected)
 * @param {string} childName  display name, already defaulted by the caller
 * @returns {{ title: string, body: string, tamper: boolean }}
 */
function describeBypassReason(reason, childName) {
  // Family Control: Arabic wording, Android only (desktop reasons removed).
  const who = childName || 'طفلك'
  const r = String(reason || '')

  switch (r) {
    // --- The child actively defeated enforcement -----------------------------
    case 'accessibility_disabled':
      return {
        title: 'الحماية معطّلة على هاتف ' + who,
        body: who + ' أطفأ صلاحية تسهيلات الاستخدام الخاصة بالتطبيق.',
        tamper: true,
      }
    case 'device_admin_disabled':
      return {
        title: 'الحماية معطّلة على هاتف ' + who,
        body: who + ' أزال صلاحية مسؤول الجهاز الخاصة بالتطبيق.',
        tamper: true,
      }
    case 'force_stopped':
      return {
        title: 'أُوقف التطبيق على هاتف ' + who,
        body: who + ' أوقف التطبيق بالقوة. الحظر لا يعمل الآن.',
        tamper: true,
      }

    // The service is switched ON but the OS stopped it (memory pressure, etc.):
    // not the child's doing, so no blame.
    case 'accessibility_not_connected':
      return {
        title: 'الحظر متوقف مؤقتًا على هاتف ' + who,
        body: 'أوقف الهاتف خدمة الحماية ويعيد تشغيلها. الحظر لا يعمل حتى تعود، '
          + 'وهذا ليس من فعل ' + who + '.',
        tamper: false,
      }
    case 'clock_changed':
      return {
        title: 'تم تغيير ساعة الهاتف',
        body: who + ' غيّر ساعة الهاتف، وهذا قد يلغي الحدود اليومية والأوقات المحددة.',
        tamper: true,
      }
    case 'timezone_changed':
      return {
        title: 'تم تغيير المنطقة الزمنية',
        body: who + ' غيّر المنطقة الزمنية للهاتف، وهذا قد يلغي الحدود اليومية والأوقات المحددة.',
        tamper: true,
      }

    default:
      // An unrecognised reason. Don't guess at blame.
      return {
        title: 'الحماية متوقفة على هاتف ' + who,
        body: 'الحظر لا يعمل على هاتف ' + who + (r ? ' (' + r + ').' : '.'),
        tamper: false,
      }
  }
}

module.exports = { describeBypassReason, isTamperReason, NON_TAMPER_REASONS }
