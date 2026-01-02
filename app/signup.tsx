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
import { Button, Card, SegmentedButtons, TextInput } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, commonStyles } from "../constants/styles";
import { useAuth } from "../contexts/AuthContext";

export default function SignUpScreen() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [level, setLevel] = useState("DELF A1");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const { signup } = useAuth();

  const validateEmail = (email: string) => {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  };

  const handleSignup = async () => {
    if (
      !username.trim() ||
      !email.trim() ||
      !password.trim() ||
      !confirmPassword.trim()
    ) {
      Alert.alert("Error", "Please fill in all fields");
      return;
    }
    if (!validateEmail(email)) {
      Alert.alert("Error", "Please enter a valid email");
      return;
    }
    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Error", "Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await signup(username, email, password, level);
      Alert.alert("Signup Successful", "Account created! Please log in.", [
        { text: "OK", onPress: () => router.push("/login") },
      ]);
    } catch (err) {
      console.warn("Signup error", err);
      // signup shows alerts inside context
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
          <Text style={commonStyles.title}>Create Account</Text>
          <Text style={styles.subtitle}>Join FrancoPass</Text>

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
                label="Email"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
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
              <TextInput
                label="Confirm Password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirmPassword}
                style={styles.input}
                editable={!loading}
                mode="outlined"
                right={
                  <TextInput.Icon
                    icon={showConfirmPassword ? "eye-off" : "eye"}
                    onPress={() => setShowConfirmPassword(!showConfirmPassword)}
                  />
                }
              />

              <Text style={styles.levelLabel}>Select Your Level:</Text>
              <SegmentedButtons
                value={level}
                onValueChange={setLevel}
                buttons={[
                  { value: "DELF A1", label: "A1" },
                  { value: "DELF A2", label: "A2" },
                  { value: "DELF B1", label: "B1" },
                  { value: "DELF B2", label: "B2" },
                ]}
                style={styles.segmentedButtons}
              />

              <Button
                mode="contained"
                onPress={handleSignup}
                disabled={loading}
                style={styles.signupButton}
                labelStyle={styles.buttonLabel}
              >
                {loading ? (
                  <ActivityIndicator color={Colors.white} />
                ) : (
                  "Create Account"
                )}
              </Button>

              <Button
                mode="text"
                onPress={() => router.push("/login")}
                disabled={loading}
                style={styles.loginLink}
              >
                Already have an account? Sign In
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
    paddingTop: 20,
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
    marginBottom: 16,
  },
  cardContent: { padding: 20 },
  input: { marginBottom: 14, backgroundColor: Colors.white },
  levelLabel: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFD700",
    marginBottom: 12,
    marginTop: 8,
  },
  segmentedButtons: { marginBottom: 20, width: "100%", alignSelf: "stretch" },
  signupButton: {
    marginTop: 20,
    backgroundColor: Colors.black,
    paddingVertical: 8,
    borderRadius: 8,
  },
  buttonLabel: { color: Colors.white, fontSize: 15, fontWeight: "700" },
  loginLink: { marginTop: 12 },
});
