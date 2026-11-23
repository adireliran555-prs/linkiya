import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, haptic, Input, Label, ModalHeader, Txt } from '@/components/ui';
import { t } from '@/lib/strings';
import { peekPendingHref, setPendingHref, takePendingHref } from '@/lib/pending';
import { supabase } from '@/lib/supabase';
import { space, useTheme } from '@/lib/theme';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export default function Auth() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'signup' | 'login'>(params.mode === 'login' ? 'login' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const valid = EMAIL_RE.test(email.trim()) && password.length >= 6 && (mode === 'login' || name.trim().length > 0);

  const submit = async () => {
    setError(null);
    if (!EMAIL_RE.test(email.trim())) return setError(t('auth.email.invalid'));
    if (password.length < 6) return setError(t('auth.password.short'));
    setBusy(true);
    try {
      const creds = { email: email.trim().toLowerCase(), password };
      if (mode === 'signup') {
        // Right after the account is created, ask which cards/clubs they have.
        // (An invite or share that brought them here wins — it is replayed instead.)
        const ours = !peekPendingHref();
        if (ours) setPendingHref('/clubs?onboarding=1');
        const { error } = await supabase.auth.signUp({ ...creds, options: { data: { display_name: name.trim() } } });
        if (error) {
          if (ours) takePendingHref();
          if (/already|registered|exists/i.test(error.message)) {
            setMode('login');
            throw new Error(t('auth.error.exists'));
          }
          throw error;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword(creds);
        if (error) throw new Error(/invalid/i.test(error.message) ? t('auth.error.credentials') : t('auth.error.generic'));
      }
      haptic.success();
      // Stack.Protected swaps to the tabs once the session lands.
    } catch (e) {
      haptic.error();
      setError(e instanceof Error && /[֐-׿]/.test(e.message) ? e.message : t('auth.error.generic'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ModalHeader onClose={() => router.back()} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: space.xxl, paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          <Txt v="display">{mode === 'signup' ? t('auth.signup.title') : t('auth.login.title')}</Txt>
          <Txt v="body" color={c.textSecondary} style={{ marginTop: space.sm }}>
            {t('auth.subtitle')}
          </Txt>
          {mode === 'signup' ? (
            <>
              <Label>{t('auth.name')}</Label>
              <Input value={name} onChangeText={setName} placeholder={t('auth.name.placeholder')} textContentType="givenName" autoComplete="given-name" returnKeyType="next" />
            </>
          ) : null}
          <Label>{t('auth.email')}</Label>
          <Input
            ltr
            value={email}
            onChangeText={setEmail}
            placeholder={t('auth.email.placeholder')}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            textContentType="emailAddress"
            autoComplete="email"
          />
          <Label>{t('auth.password')}</Label>
          <Input
            ltr
            value={password}
            onChangeText={setPassword}
            placeholder={t('auth.password.placeholder')}
            secureTextEntry
            textContentType={mode === 'signup' ? 'newPassword' : 'password'}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
            onSubmitEditing={submit}
          />
          {error ? (
            <Txt v="footnote" color={c.danger} style={{ marginTop: space.md }}>
              {error}
            </Txt>
          ) : null}
          <View style={{ height: space.xxl }} />
          <Button title={mode === 'signup' ? t('auth.signup.cta') : t('auth.login.cta')} onPress={submit} loading={busy} disabled={!valid} />
          <Button
            kind="ghost"
            title={mode === 'signup' ? t('auth.switchToLogin') : t('auth.switchToSignup')}
            onPress={() => {
              setError(null);
              setMode(mode === 'signup' ? 'login' : 'signup');
            }}
            style={{ marginTop: space.sm }}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
