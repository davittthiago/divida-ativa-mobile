/**
 * AuthGuard — redireciona para /login se o usuário não estiver autenticado.
 * Usado no _layout.tsx das tabs para proteger todas as telas autenticadas.
 */
import React, { useEffect } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { useRouter, useSegments } from 'expo-router';
import { useDevedores } from '@/context/DevedoresContext';
import { useColors } from '@/hooks/use-colors';
import { Platform } from 'react-native';

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isLoggedIn, loading } = useDevedores();
  const router = useRouter();
  const segments = useSegments();
  const colors = useColors();

  useEffect(() => {
    // No web, o login é gerenciado pelo backend (cookie de sessão)
    // então não redirecionamos automaticamente
    if (Platform.OS === 'web') return;

    if (loading) return; // Aguarda inicialização

    const inLoginPage = segments[0] === 'login';

    if (!isLoggedIn && !inLoginPage) {
      router.replace('/login' as never);
    } else if (isLoggedIn && inLoginPage) {
      router.replace('/(tabs)/' as never);
    }
  }, [isLoggedIn, loading, segments, router]);

  // Mostra loading enquanto verifica autenticação
  if (loading && Platform.OS !== 'web') {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return <>{children}</>;
}
