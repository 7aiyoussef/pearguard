// app/_layout.tsx
import { useEffect } from 'react'
import { I18nManager } from 'react-native'
import { Stack } from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import {
  useFonts,
  Nunito_300Light,
  Nunito_400Regular,
  Nunito_600SemiBold,
  Nunito_700Bold,
} from '@expo-google-fonts/nunito'

SplashScreen.preventAutoHideAsync().catch(() => {})

// Family Control: Arabic interface, right-to-left. Takes effect from the next
// app start after the first launch (React Native applies it on reload).
try {
  I18nManager.allowRTL(true)
  if (!I18nManager.isRTL) I18nManager.forceRTL(true)
} catch (_e) {}

export default function RootLayout () {
  const [loaded] = useFonts({
    Nunito_300Light,
    Nunito_400Regular,
    Nunito_600SemiBold,
    Nunito_700Bold,
  })

  useEffect(() => {
    if (loaded) SplashScreen.hideAsync().catch(() => {})
  }, [loaded])

  if (!loaded) return null

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="setup" />
      <Stack.Screen name="join" />
      <Stack.Screen name="child-setup" options={{ headerShown: false, gestureEnabled: false }} />
    </Stack>
  )
}
