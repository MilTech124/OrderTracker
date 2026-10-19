import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LogIn } from 'lucide-react-native';
import { useAuth } from '../src/auth/AuthContext.jsx';
import AppText from '../src/ui/AppText.jsx';
import Button from '../src/ui/Button.jsx';
import { ErrorBox, Rule } from '../src/ui/parts.jsx';
import { SIGNAL, INK_FIXED, radius } from '../src/ui/theme.js';
import { useTheme } from '../src/ui/ThemeContext.jsx';

function Field({ label, inputRef, ...props }) {
  const { colors } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label" tone="muted">{label}</AppText>
      <TextInput
        ref={inputRef}
        accessibilityLabel={label}
        placeholderTextColor={colors.textFaint}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          minHeight: 52, // pola na telefonie ≥ 16 px: bez powiększania na iOS
          fontSize: 17,
          fontFamily: 'Archivo_400Regular',
          color: colors.ink,
          backgroundColor: colors.surface,
          borderRadius: radius.lg,
          borderWidth: focused ? 2 : 1,
          borderColor: focused ? colors.ink : colors.lineStrong,
          paddingHorizontal: 14,
        }}
        {...props}
      />
    </View>
  );
}

export default function Login() {
  const { signIn } = useAuth();
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const passwordRef = useRef(null);

  async function submit() {
    if (!email.trim() || !password) {
      setError('Wpisz e-mail i hasło.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signIn(email, password); // po sukcesie Stack.Protected przełącza na panel
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.paper }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ backgroundColor: colors.rail, paddingTop: insets.top + 32, paddingBottom: 28, paddingHorizontal: 24, gap: 16 }}>
          <View
            style={{
              width: 56, height: 56, borderRadius: radius.xl, backgroundColor: SIGNAL, borderWidth: 3, borderColor: INK_FIXED,
              alignItems: 'center', justifyContent: 'center',
            }}
          >
            <AppText variant="display" tone="fixedInk" style={{ fontSize: 26 }}>OT</AppText>
          </View>
          <View>
            <AppText variant="display" tone="white">Order Tracker</AppText>
            <AppText variant="body" style={{ color: 'rgba(255,255,255,0.75)' }}>Panel kierowcy</AppText>
          </View>
        </View>
        <Rule />
        <View style={{ padding: 24, gap: 16, paddingBottom: insets.bottom + 24 }}>
          <ErrorBox message={error} />
          <Field
            label="E-mail"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            autoCorrect={false}
            keyboardType="email-address"
            returnKeyType="next"
            textContentType="username"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
          <Field
            label="Hasło"
            inputRef={passwordRef}
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={submit}
          />
          <Button label="Zaloguj się" icon={LogIn} size="main" loading={busy} onPress={submit} />
          <AppText variant="small" tone="muted" style={{ textAlign: 'center' }}>
            Konto kierowcy zakłada dyspozytor. Zalogujesz się raz — sesja zostaje na telefonie.
          </AppText>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
