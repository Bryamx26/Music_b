import { Doto_800ExtraBold } from '@expo-google-fonts/doto/800ExtraBold';
import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { hide as hideSplashScreen, preventAutoHideAsync } from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';

import { SkippedTrackNotice } from '@/features/player/SkippedTrackNotice';
import { FailureScreen } from '@/features/startup/FailureScreen';
import { useStartup } from '@/features/startup/useStartup';
import { ServicesProvider } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { colors, fonts } from '@/ui/theme';

void preventAutoHideAsync();

export default function RootLayout() {
  const { startup, open } = useStartup();
  const [areFontsLoaded, fontError] = useFonts({
    [fonts.text]: Geist_400Regular,
    [fonts.dots]: Doto_800ExtraBold,
  });
  const isLoading = startup.status === 'opening' || !(areFontsLoaded || fontError);

  useEffect(() => {
    if (!isLoading) hideSplashScreen();
  }, [isLoading]);

  if (isLoading) return null;
  if (startup.status === 'failed') {
    const { startupTitle, startupBody } = STRINGS.failure;
    return <FailureScreen title={startupTitle} body={startupBody} onRestart={open} />;
  }
  return (
    <ServicesProvider services={startup.services}>
      <StatusBar barStyle="light-content" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.smokeBottom },
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="player" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="import" />
      </Stack>
      <SkippedTrackNotice />
    </ServicesProvider>
  );
}
