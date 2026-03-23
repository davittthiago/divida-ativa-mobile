import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenContainer } from '@/components/screen-container';
import { useColors } from '@/hooks/use-colors';
import { useDevedores } from '@/context/DevedoresContext';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function LoginScreen() {
  const colors = useColors();
  const router = useRouter();
  const { login } = useDevedores();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      setErro('Preencha o usuário e a senha.');
      return;
    }
    setErro('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      router.replace('/(tabs)/' as never);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('401') || msg.includes('UNAUTHORIZED') || msg.includes('Credenciais')) {
        setErro('Usuário ou senha incorretos.');
      } else {
        setErro('Erro ao conectar ao servidor. Verifique sua conexão.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Logo / Branding */}
          <View style={styles.brandArea}>
            <View style={[styles.logoBox, { backgroundColor: colors.primary }]}>
              <IconSymbol name="building.columns.fill" size={36} color="#fff" />
            </View>
            <Text style={[styles.titulo, { color: colors.foreground }]}>
              Dívida Ativa
            </Text>
            <Text style={[styles.subtitulo, { color: colors.muted }]}>
              Gestão Municipal
            </Text>
          </View>

          {/* Card de login */}
          <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground }]}>
              Entrar no sistema
            </Text>
            <Text style={[styles.cardSub, { color: colors.muted }]}>
              Use as mesmas credenciais do sistema web
            </Text>

            {/* Campo usuário */}
            <View style={styles.campo}>
              <Text style={[styles.label, { color: colors.foreground }]}>Usuário</Text>
              <View style={[styles.inputWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <IconSymbol name="person.fill" size={18} color={colors.muted} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  placeholder="Digite seu usuário"
                  placeholderTextColor={colors.muted}
                  value={username}
                  onChangeText={setUsername}
                  autoCapitalize="none"
                  autoCorrect={false}
                  returnKeyType="next"
                  editable={!loading}
                />
              </View>
            </View>

            {/* Campo senha */}
            <View style={styles.campo}>
              <Text style={[styles.label, { color: colors.foreground }]}>Senha</Text>
              <View style={[styles.inputWrap, { borderColor: colors.border, backgroundColor: colors.background }]}>
                <IconSymbol name="doc.text.fill" size={18} color={colors.muted} />
                <TextInput
                  style={[styles.input, { color: colors.foreground }]}
                  placeholder="Digite sua senha"
                  placeholderTextColor={colors.muted}
                  value={password}
                  onChangeText={setPassword}
                  secureTextEntry={!showPassword}
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  editable={!loading}
                />
                <TouchableOpacity onPress={() => setShowPassword(v => !v)} style={styles.eyeBtn}>
                  <IconSymbol
                    name={showPassword ? 'checkmark.circle.fill' : 'checkmark.circle'}
                    size={20}
                    color={colors.muted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Erro */}
            {!!erro && (
              <View style={[styles.erroBox, { backgroundColor: colors.error + '18', borderColor: colors.error + '40' }]}>
                <IconSymbol name="exclamationmark.triangle.fill" size={16} color={colors.error} />
                <Text style={[styles.erroText, { color: colors.error }]}>{erro}</Text>
              </View>
            )}

            {/* Botão entrar */}
            <TouchableOpacity
              style={[styles.btnEntrar, { backgroundColor: colors.primary }, loading && styles.btnDisabled]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.8}
            >
              {loading ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <>
                  <IconSymbol name="arrow.right" size={18} color="#fff" />
                  <Text style={styles.btnEntrarText}>Entrar</Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Rodapé */}
          <Text style={[styles.rodape, { color: colors.muted }]}>
            Prefeitura Municipal — Sistema de Dívida Ativa
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
    gap: 24,
  },
  brandArea: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  logoBox: {
    width: 72,
    height: 72,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  titulo: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  subtitulo: {
    fontSize: 14,
    fontWeight: '400',
  },
  card: {
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    gap: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
  },
  cardSub: {
    fontSize: 13,
    marginTop: -8,
  },
  campo: {
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  eyeBtn: {
    padding: 2,
  },
  erroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
  },
  erroText: {
    fontSize: 13,
    flex: 1,
  },
  btnEntrar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
    marginTop: 4,
  },
  btnDisabled: {
    opacity: 0.6,
  },
  btnEntrarText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
  rodape: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 8,
  },
});
