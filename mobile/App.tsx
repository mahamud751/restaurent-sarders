import React, { useEffect } from 'react';
import { StatusBar } from 'react-native';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { useRealtime, useSettings } from './src/hooks';
import AppNavigator from './src/navigation/AppNavigator';
import { useAuth } from './src/store/auth';
import { colors } from './src/theme';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 20_000,
    },
  },
});

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.background,
    card: colors.surface,
    text: colors.text,
    border: colors.border,
    primary: colors.primary,
  },
};

function AppRoot() {
  const hydrate = useAuth(s => s.hydrate);

  useEffect(() => {
    hydrate();
  }, [hydrate]);

  useRealtime();
  useSettings();

  return (
    <NavigationContainer theme={navTheme}>
      <StatusBar barStyle="dark-content" />
      <AppNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AppRoot />
        <Toast position="top" topOffset={54} />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
