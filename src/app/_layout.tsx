import { Geist_400Regular } from '@expo-google-fonts/geist/400Regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { hide as hideSplashScreen, preventAutoHideAsync } from 'expo-splash-screen';
import { useEffect } from 'react';
import { StatusBar } from 'react-native';

import { SkippedTracksNotice } from '@/features/player/SkippedTracksNotice';
import { FailureScreen } from '@/features/startup/FailureScreen';
import { useStartup } from '@/features/startup/useStartup';
import { ServicesProvider } from '@/services/ServicesContext';
import { STRINGS } from '@/strings';
import { colors, fonts } from '@/ui/theme';

import DotoRoundExtraBold from '../../assets/fonts/DotoRound-ExtraBold.ttf';

void preventAutoHideAsync();

export default function RootLayout() {
  const { startup, open } = useStartup();
  const [areFontsLoaded, fontError] = useFonts({
    [fonts.text]: Geist_400Regular,
    [fonts.dots]: DotoRoundExtraBold,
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
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="player" options={{ animation: 'slide_from_bottom' }} />
        <Stack.Screen name="search" options={{ animation: 'fade' }} />
      </Stack>
      <SkippedTracksNotice />
    </ServicesProvider>
  );
}
