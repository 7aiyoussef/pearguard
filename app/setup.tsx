// app/setup.tsx
//
// First-launch mode selection screen.
// Shown only when no mode is stored in Hyperbee (new device / fresh install).
// User taps "I'm a Parent" or "I'm a Child".
// Parent path: calls setMode then shows PIN setup step before navigating to /.
// Child path: calls setMode then navigates directly to /child-setup.

import { useState, useRef } from 'react'
import { View, Text, TouchableOpacity, TextInput, StyleSheet, ActivityIndicator, ScrollView, KeyboardAvoidingView, Platform, InputAccessoryView, Keyboard, TouchableWithoutFeedback } from 'react-native'
import { useRouter } from 'expo-router'
import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system/legacy'
import NativeIcon from './NativeIcon'
import { RolePicture } from '../src/rn-setup-pictures'
import { validatePin, MAX_PIN_LENGTH } from '../src/pin-rules'
import { colors, spacing, radius, typography, fontFamily } from '../src/rn-theme'

let _callBare: ((method: string, args: any) => Promise<any>) | null = null

export function setBareCaller (fn: (method: string, args: any) => Promise<any>) {
  _callBare = fn
}

export function getBareCaller() { return _callBare }

export default function SetupScreen () {
  const [step, setStep]               = useState<'mode' | 'name' | 'pin' | 'restored'>('mode')
  const [selectedMode, setSelectedMode] = useState<'parent' | 'child' | null>(null)
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState<string | null>(null)
  const [name, setName]               = useState('')
  const [pin, setPin]                 = useState('')
  const [confirmPin, setConfirmPin]   = useState('')
  const confirmPinRef                 = useRef<TextInput>(null)
  const pinScrollRef                  = useRef<ScrollView>(null)
  const [pinShifted, setPinShifted]   = useState(false)
  const router = useRouter()
  const pinAccessoryID = 'pinAccessoryDone'

  async function restoreFromBackup () {
    if (!_callBare) { setError('التطبيق غير جاهز بعد، انتظر قليلًا'); return }
    setError(null)
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', '*/*'],
        copyToCacheDirectory: true,
        multiple: false,
      })
      if (res.canceled) return
      const asset = res.assets && res.assets[0]
      if (!asset) { setError('لم يُختر ملف.'); return }
      setLoading(true)
      const content = await FileSystem.readAsStringAsync(asset.uri, { encoding: FileSystem.EncodingType.UTF8 })
      if (!content.trim()) throw new Error('الملف المختار فارغ.')
      await _callBare('backup:import', { jsonString: content, allowOverwrite: true })
      setLoading(false)
      setStep('restored')
    } catch (e: any) {
      setError(e?.message || 'تعذّرت استعادة النسخة الاحتياطية.')
      setLoading(false)
    }
  }

  async function selectMode (mode: 'parent' | 'child') {
    if (!_callBare) { setError('التطبيق غير جاهز بعد، انتظر قليلًا'); return }
    setLoading(true)
    try {
      await _callBare('setMode', [mode])
      setSelectedMode(mode)
      setLoading(false)
      setStep('name')
    } catch (e: any) {
      setError(e.message)
      setLoading(false)
    }
  }

  async function handleSetName () {
    if (!_callBare) return
    if (!name.trim()) { setError('الاسم مطلوب.'); return }
    setError(null)
    setLoading(true)
    try {
      await _callBare('identity:setName', { name: name.trim() })
      setLoading(false)
      if (selectedMode === 'parent') {
        setStep('pin')
      } else {
        router.replace('/child-setup')
      }
    } catch (e: any) {
      setError(e.message || 'تعذّر حفظ الاسم. حاول مرة أخرى.')
      setLoading(false)
    }
  }

  async function handleSetPin () {
    if (!_callBare) return
    const pinError = validatePin(pin)
    if (pinError) { setError(pinError); return }
    if (pin !== confirmPin) { setError('PINs do not match.'); setConfirmPin(''); return }
    setError(null)
    setLoading(true)
    try {
      await _callBare('pin:set', { pin })
      router.replace('/')
    } catch (e: any) {
      setError(e.message || 'تعذّر حفظ الرمز. حاول مرة أخرى.')
      setLoading(false)
    }
  }

  if (step === 'restored') {
    return (
      <View style={styles.container}>
        <View style={[styles.iconCircle, styles.iconCircleGreen]}>
          <NativeIcon name="DownloadSimple" size={32} color={colors.primaryLight} />
        </View>
        <Text style={styles.title}>تمت استعادة النسخة</Text>
        <Text style={styles.subtitle}>
          استُعيدت هويتك كوالد والأطفال المقترنون والقواعد.
          {'\n\n'}
          أغلق التطبيق تمامًا ثم افتحه من جديد لإكمال التحميل.
        </Text>
      </View>
    )
  }

  if (step === 'name') {
    // The parent usually sets up the child's phone too, so ask for the child's
    // name there. The name is what the other phone shows for this one.
    const forChild = selectedMode === 'child'
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface.base }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <View style={styles.container}>
            <View style={[styles.iconCircle, forChild ? styles.iconCircleBlue : styles.iconCircleGreen]}>
              <NativeIcon name="User" size={32} color={forChild ? colors.accent : colors.primaryLight} />
            </View>
            <Text style={styles.title}>{forChild ? 'ما اسم طفلك؟' : 'ما اسمك؟'}</Text>
            <Text style={styles.subtitle}>
              {forChild ? 'يظهر هذا الاسم على هاتفك لهذا الهاتف.' : 'يظهر هذا الاسم لك على هاتف طفلك.'}
            </Text>

            {error && <Text style={styles.error}>{error}</Text>}

            {loading ? (
              <ActivityIndicator color={colors.primary} size="large" />
            ) : (
              <View style={styles.form}>
                <Text style={styles.label}>{forChild ? 'اسم الطفل' : 'اسمك'}</Text>
                <TextInput
                  style={styles.input}
                  value={name}
                  onChangeText={(v) => { setName(v); setError(null) }}
                  placeholder={forChild ? 'اسمه' : 'اسمك'}
                  placeholderTextColor={colors.text.muted}
                  maxLength={30}
                  autoFocus
                />
                <TouchableOpacity style={styles.btnSave} onPress={handleSetName}>
                  <Text style={styles.btnSaveText}>متابعة</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    )
  }

  if (step === 'pin') {
    return (
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.surface.base }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={pinScrollRef} contentContainerStyle={[styles.container, { flex: undefined, flexGrow: 1 }, pinShifted ? { justifyContent: 'flex-start', paddingTop: 20, paddingBottom: 20 } : { justifyContent: 'center' }]} keyboardShouldPersistTaps="handled">
          <View style={[styles.iconCircle, styles.iconCircleGreen]}>
            <NativeIcon name="LockSimple" size={32} color={colors.primaryLight} />
          </View>
          <Text style={styles.title}>تعيين رمز السماح</Text>
          <Text style={styles.subtitle}>
            يُدخل الطفل هذا الرمز على شاشة الحظر للحصول على وصول مؤقت.
            يمكنك تغييره لاحقًا من الإعدادات.
          </Text>

          {error && <Text style={styles.error}>{error}</Text>}

          {loading ? (
            <ActivityIndicator color={colors.primary} size="large" />
          ) : (
            <View style={styles.form}>
              <Text style={styles.label}>الرمز (من 4 إلى {MAX_PIN_LENGTH} أرقام)</Text>
              <TextInput
                style={styles.input}
                value={pin}
                onChangeText={(v) => {
                  setPin(v);
                  setError(null);
                }}
                placeholder="مثال: 1234"
                placeholderTextColor={colors.text.muted}
                keyboardType="numeric"
                secureTextEntry
                maxLength={MAX_PIN_LENGTH}
                inputAccessoryViewID={Platform.OS === 'ios' ? pinAccessoryID : undefined}
              />
              <Text style={styles.label}>تأكيد الرمز</Text>
              <TextInput
                ref={confirmPinRef}
                style={styles.input}
                value={confirmPin}
                onChangeText={(v) => { setConfirmPin(v); setError(null) }}
                onFocus={() => {
                  setPinShifted(true);
                  setTimeout(() => pinScrollRef.current?.scrollToEnd({ animated: true }), 50);
                }}
                placeholder="أعد كتابة الرمز"
                placeholderTextColor={colors.text.muted}
                keyboardType="numeric"
                secureTextEntry
                maxLength={MAX_PIN_LENGTH}
                inputAccessoryViewID={Platform.OS === 'ios' ? pinAccessoryID : undefined}
              />
              <TouchableOpacity style={styles.btnSave} onPress={handleSetPin}>
                <Text style={styles.btnSaveText}>حفظ الرمز</Text>
              </TouchableOpacity>
            </View>
          )}
        </ScrollView>
        {Platform.OS === 'ios' && (
          <InputAccessoryView nativeID={pinAccessoryID}>
            <View style={styles.accessoryBar}>
              <TouchableOpacity onPress={() => Keyboard.dismiss()} style={styles.accessoryBtn}>
                <Text style={styles.accessoryBtnText}>تم</Text>
              </TouchableOpacity>
            </View>
          </InputAccessoryView>
        )}
      </KeyboardAvoidingView>
    )
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>مرحبًا بك في Family Control</Text>
      <Text style={[styles.subtitle, styles.subtitleRole]}>لمن هذا الهاتف؟</Text>

      <RolePicture />
      <Text style={styles.roleLead}>تضع القواعد على هاتفك، ويطبّقها هاتف طفلك حتى دون إنترنت.</Text>

      {error && <Text style={styles.error}>{error}</Text>}

      {loading ? (
        <ActivityIndicator color={colors.primary} size="large" />
      ) : (
        <View style={styles.buttons}>
          <TouchableOpacity style={[styles.btn, styles.btnParent]} onPress={() => selectMode('parent')}>
            <NativeIcon name="Shield" size={36} color={colors.primary} />
            <Text style={styles.btnTitle}>هذا هاتفي</Text>
            <Text style={styles.btnSub}>أنا الوالد، وأضع القواعد.</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.btn, styles.btnChild]} onPress={() => selectMode('child')}>
            <NativeIcon name="User" size={36} color={colors.accent} />
            <Text style={styles.btnTitle}>هذا هاتف طفلي</Text>
            <Text style={styles.btnSub}>يطبّق القواعد من هاتفي.</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.restoreLink} onPress={restoreFromBackup}>
            <NativeIcon name="DownloadSimple" size={16} color={colors.text.secondary} />
            <Text style={styles.restoreLinkText}>استعادة الوالد من نسخة احتياطية</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  container:   { flex: 1, backgroundColor: colors.surface.base, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
  title:       { color: colors.text.primary, fontSize: 26, fontFamily: fontFamily.light, marginBottom: spacing.sm, textAlign: 'center' },
  subtitle:    { color: colors.text.secondary, fontSize: typography.subheading.fontSize, fontFamily: fontFamily.regular, marginBottom: spacing.xxxl - 8, textAlign: 'center' },
  subtitleRole:{ marginBottom: spacing.xl },
  roleLead:    { color: colors.text.secondary, fontSize: typography.body.fontSize, fontFamily: fontFamily.regular, lineHeight: 21, marginBottom: spacing.xl, textAlign: 'center' },
  error:       { color: colors.error, fontSize: typography.body.fontSize, fontFamily: fontFamily.regular, marginBottom: spacing.base, textAlign: 'center' },
  buttons:     { width: '100%', gap: spacing.base },
  btn:         { borderRadius: radius.xl, padding: spacing.xl, alignItems: 'center', gap: spacing.md - 2 },
  iconCircle:  { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.base },
  iconCircleGreen: { backgroundColor: colors.surface.tintedGreen, borderWidth: 2, borderColor: colors.primary },
  iconCircleBlue:  { backgroundColor: colors.surface.tintedBlue, borderWidth: 2, borderColor: colors.accent },
  btnParent:   { backgroundColor: colors.surface.tintedGreen, borderWidth: 1, borderColor: colors.primary },
  btnChild:    { backgroundColor: colors.surface.tintedBlue, borderWidth: 1, borderColor: colors.accent },
  btnTitle:    { color: colors.text.primary, fontSize: 18, fontFamily: fontFamily.semibold },
  btnSub:      { color: colors.text.muted, fontSize: 13, fontFamily: fontFamily.regular, textAlign: 'center' },
  form:        { width: '100%', gap: spacing.md },
  label:       { color: colors.text.secondary, fontSize: typography.body.fontSize, fontFamily: fontFamily.regular, marginBottom: 2 },
  input:       { backgroundColor: colors.surface.input, color: colors.text.primary, borderRadius: radius.md, padding: 14, fontSize: typography.subheading.fontSize, fontFamily: fontFamily.regular, borderWidth: 1, borderColor: colors.border, width: '100%' },
  btnSave:     { backgroundColor: colors.primary, borderRadius: radius.lg, padding: spacing.base, alignItems: 'center', marginTop: spacing.sm },
  btnSaveText: { color: colors.primaryOn, fontSize: 17, fontFamily: fontFamily.bold },
  accessoryBar: { backgroundColor: colors.surface.card, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: spacing.base, paddingVertical: spacing.sm },
  accessoryBtn: { paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  accessoryBtnText: { color: colors.primary, fontSize: 16, fontFamily: fontFamily.semibold },
  restoreLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.md, marginTop: spacing.sm },
  restoreLinkText: { color: colors.text.secondary, fontSize: typography.body.fontSize, fontFamily: fontFamily.regular, textDecorationLine: 'underline' },
})
