import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
} from "react-native";
import { Button, Card, TextInput } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, commonStyles } from "../constants/styles";
import { useAuth } from "../contexts/AuthContext";

export default function LoginScreen() {
  const router = useRouter();
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleLogin = async () => {
    if (!username.trim() || !password.trim()) {
      Alert.alert("Error", "Please enter username and password");
      return;
    }
    setLoading(true);
    try {
      await login(username, password);
      // After login, navigate directly to the dashboard route so the user
      // lands on the Home tab reliably.
      router.replace("/(tabs)/dashboard");
    } catch (err) {
      console.warn("Login error", err);
      // login shows alerts in context
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={commonStyles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Text style={commonStyles.title}>FrancoPass</Text>
          <Text style={styles.subtitle}>Sign In</Text>

          <Card style={styles.card}>
            <Card.Content style={styles.cardContent}>
              <TextInput
                label="Username"
                value={username}
                onChangeText={setUsername}
                style={styles.input}
                editable={!loading}
                mode="outlined"
              />
              <TextInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPassword}
                style={styles.input}
                editable={!loading}
                mode="outlined"
                right={
                  <TextInput.Icon
                    icon={showPassword ? "eye-off" : "eye"}
                    onPress={() => setShowPassword(!showPassword)}
                  />
                }
              />

              <Button
                mode="contained"
                onPress={handleLogin}
                disabled={loading}
                style={styles.loginButton}
                labelStyle={styles.buttonLabel}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  "Sign In"
                )}
              </Button>

              <Button
                mode="outlined"
                onPress={() => router.push("/signup")}
                disabled={loading}
                style={styles.signupButton}
              >
                Create a New Account
              </Button>
            </Card.Content>
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 40,
    paddingBottom: 40,
    alignItems: "center",
  },
  subtitle: {
    fontSize: 16,
    color: Colors.white,
    textAlign: "center",
    marginBottom: 24,
    fontWeight: "500",
  },
  card: {
    width: "100%",
    maxWidth: 520,
    marginHorizontal: 0,
    backgroundColor: Colors.white,
    elevation: 2,
    borderRadius: 12,
  },
  cardContent: { padding: 20 },
  input: { marginBottom: 14, backgroundColor: Colors.white },
  loginButton: {
    marginTop: 16,
    backgroundColor: Colors.black,
    paddingVertical: 8,
    borderRadius: 8,
  },
  buttonLabel: { color: Colors.white, fontSize: 15, fontWeight: "700" },
  signupButton: { marginTop: 12, borderColor: Colors.black, borderWidth: 1.5 },
});
