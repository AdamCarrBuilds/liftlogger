import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';
import { signInWithGoogle } from '../supabase';

export default function LoginScreen() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      await signInWithGoogle();
    } catch (e) {
      setError(e.message || String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.wrap}>
      <Text style={styles.logo}>LiftLogger</Text>
      <Text style={styles.tag}>Log the work. Keep the history.</Text>
      <Pressable style={({ pressed }) => [styles.btn, pressed && { opacity: 0.8 }]} onPress={go} disabled={busy}>
        {busy ? (
          <ActivityIndicator color="#1f1f1f" />
        ) : (
          <>
            <Text style={styles.g}>G</Text>
            <Text style={styles.btnText}>Continue with Google</Text>
          </>
        )}
      </Pressable>
      {!!error && <Text style={styles.error}>{error}</Text>}
      <Text style={styles.fine}>Your templates and workouts are saved to your account, so they follow you to any device.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'center', padding: 32, backgroundColor: colors.bg },
  logo: { color: colors.text, fontSize: 36, fontWeight: '800', letterSpacing: -0.5 },
  tag: { color: colors.muted, fontSize: 16, marginTop: 6, marginBottom: 48 },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: '#ffffff',
    borderRadius: 10,
    height: 52,
  },
  g: { color: '#4285F4', fontSize: 20, fontWeight: '800' },
  btnText: { color: '#1f1f1f', fontSize: 16, fontWeight: '600' },
  error: { color: colors.danger, marginTop: 16, fontSize: 14 },
  fine: { color: colors.muted, fontSize: 13, marginTop: 24, lineHeight: 19 },
});
