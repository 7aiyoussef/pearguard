const { describeBypassReason, isTamperReason } = require('../src/bypass-reasons')

// Family Control: Arabic, Android-only wording. What matters is unchanged:
// real tampering names what the child did; things the phone did on its own,
// or reasons we do not recognise, never blame the child.
describe('describeBypassReason', () => {
  test('real tampering names what the child actually did', () => {
    const a = describeBypassReason('accessibility_disabled', 'Ben')
    expect(a.body).toMatch(/تسهيلات الاستخدام/)
    expect(a.body).toMatch(/Ben/)
    expect(a.tamper).toBe(true)
    expect(describeBypassReason('device_admin_disabled', 'Ben').body).toMatch(/مسؤول الجهاز/)
    expect(describeBypassReason('force_stopped', 'Ben').body).toMatch(/بالقوة/)
    expect(describeBypassReason('clock_changed', 'Ben').title).toMatch(/ساعة/)
    expect(describeBypassReason('timezone_changed', 'Ben').title).toMatch(/المنطقة الزمنية/)
  })

  test('a service the phone stopped reports the gap without blaming the child', () => {
    const a = describeBypassReason('accessibility_not_connected', 'Ben')
    expect(a.tamper).toBe(false)
    expect(a.body).toMatch(/ليس من فعل Ben/)
  })

  test('an unknown reason states the truth without inventing a cause', () => {
    const a = describeBypassReason('something-new', 'Ben')
    expect(a.tamper).toBe(false)
    expect(a.body).toMatch(/Ben/)
    expect(a.body).not.toMatch(/أطفأ|أزال|أوقف/)
  })

  test('falls back to a generic name when the child has none', () => {
    expect(describeBypassReason('accessibility_disabled', '').body).toMatch(/طفلك/)
  })

  test('isTamperReason agrees with the wording', () => {
    expect(isTamperReason('accessibility_disabled')).toBe(true)
    expect(isTamperReason('accessibility_not_connected')).toBe(false)
    expect(isTamperReason('unknown')).toBe(false)
  })
})
