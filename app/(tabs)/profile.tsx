import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Avatar, Button, Card, ProgressBar } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { API_ENDPOINTS } from "../../config/api";
import { Colors, commonStyles } from "../../constants/styles";
import { useAuth } from "../../contexts/AuthContext";

function levelFraction(level: string | undefined | null) {
  const order = ["A1", "A2", "B1", "B2"];
  if (!level) return 0.25; // Default to A1 = 25%
  const up = String(level).toUpperCase();
  const found = order.findIndex((s) => up.includes(s));
  if (found === -1) return 0.25; // Default to A1 if not found
  // A1=0, A2=1, B1=2, B2=3 -> convert to 25%, 50%, 75%, 100%
  return (found + 1) / order.length;
}

export default function ProfileScreen() {
  const { token, logout } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [signingOut, setSigningOut] = useState(false);
  const [lastFetchTime, setLastFetchTime] = useState(0);

  const fetchProfile = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000); // fail fast after 10s

      const res = await fetch(API_ENDPOINTS.PROFILE, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
      });

      clearTimeout(timeout);
      if (!res.ok) {
        const txt = await res.text();
        throw new Error(txt || "Failed to fetch profile");
      }
      const data = await res.json();
      setProfile(data);
      setLastFetchTime(Date.now());
    } catch (err: any) {
      console.warn("Profile fetch error", err);
      if (err?.name === "AbortError") {
        Alert.alert(
          "Network timeout",
          "Profile took too long to load. Please try again.",
        );
      } else {
        Alert.alert("Error", "Unable to load profile information");
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Fetch on mount
  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  // Refetch when screen comes into focus (after completing test/vocab)
  useFocusEffect(
    useCallback(() => {
      // Throttle: only refetch if at least 2 seconds have passed since last fetch
      const now = Date.now();
      if (token && !loading && now - lastFetchTime > 2000) {
        setLastFetchTime(now);
        fetchProfile();
      }
    }, [token, loading, fetchProfile, lastFetchTime]),
  );

  const onLogout = async () => {
    Alert.alert("Sign Out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          setSigningOut(true);
          try {
            await logout();
            // Navigate explicitly to the login screen to avoid unmatched routes
            router.replace("/login");
          } catch (e) {
            console.warn("Logout error", e);
            Alert.alert("Error", "Could not sign out. Try again.");
          } finally {
            setSigningOut(false);
          }
        },
      },
    ]);
  };

  if (loading) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <ActivityIndicator size="large" color={Colors.yellow} />
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <Text style={commonStyles.text}>No profile information available.</Text>
        <Button
          mode="contained"
          onPress={() => router.push("/login")}
          style={{ marginTop: 12, backgroundColor: Colors.black }}
        >
          Sign In
        </Button>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={commonStyles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <Avatar.Text
            size={100}
            label={(profile.name || profile.username || "U")
              .split(" ")
              .map((n: string) => n[0])
              .join("")}
            style={{ backgroundColor: Colors.yellow }}
            labelStyle={{
              color: Colors.black,
              fontSize: 40,
              fontWeight: "800",
            }}
          />
          <Text style={styles.userName}>
            {profile.name || profile.username}
          </Text>
          <Text style={styles.userEmail}>{profile.email}</Text>
          <View style={styles.levelBadge}>
            <Text style={styles.levelBadgeText}>{profile.level || "—"}</Text>
          </View>
        </View>

        {/* Level Progress Card */}
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionTitle}>Level Progress</Text>
            <ProgressBar
              progress={levelFraction(profile.level)}
              color={Colors.yellow}
              style={styles.progressBar}
            />
            <Text style={styles.progressText}>
              {Math.round(levelFraction(profile.level) * 100)}% towards mastery
            </Text>
          </Card.Content>
        </Card>

        {/* Test Statistics Card */}
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionTitle}>Test Statistics</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{profile.testsTaken ?? 0}</Text>
                <Text style={styles.statLabel}>Tests Taken</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {Math.round(profile.avgScore ?? 0)}%
                </Text>
                <Text style={styles.statLabel}>Average Score</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {profile.vocabWordsLearned ?? 0}
                </Text>
                <Text style={styles.statLabel}>Vocab Learned</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Badges Card */}
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.sectionTitle}>Badges Earned</Text>
            <View style={styles.badgesContainer}>
              {(profile.badges || []).length === 0 ? (
                <Text style={styles.noBadgesText}>
                  Complete tests to earn badges! 🏆
                </Text>
              ) : (
                (profile.badges || []).map((badge: string, index: number) => (
                  <View key={index} style={styles.badge}>
                    <Text style={styles.badgeText}>{badge}</Text>
                  </View>
                ))
              )}
            </View>
          </Card.Content>
        </Card>

        {/* Action Buttons */}
        <View style={styles.actionsContainer}>
          <Button
            mode="contained"
            onPress={() => router.push("/(tabs)/practice")}
            style={styles.primaryButton}
            labelStyle={styles.primaryButtonLabel}
          >
            Continue Practice
          </Button>
          <Button
            mode="outlined"
            onPress={onLogout}
            style={styles.logoutButton}
            labelStyle={styles.logoutButtonLabel}
            disabled={signingOut}
          >
            {signingOut ? "Signing Out..." : "Sign Out"}
          </Button>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 140,
  },
  profileHeader: {
    alignItems: "center",
    marginBottom: 24,
  },
  userName: {
    fontSize: 28,
    fontWeight: "800",
    color: Colors.white,
    marginTop: 16,
  },
  userEmail: {
    fontSize: 15,
    color: Colors.white,
    opacity: 0.7,
    marginTop: 4,
  },
  levelBadge: {
    backgroundColor: Colors.black,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    marginTop: 12,
  },
  levelBadgeText: {
    color: Colors.yellow,
    fontSize: 16,
    fontWeight: "700",
  },
  card: {
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    marginBottom: 16,
    backgroundColor: Colors.white,
    borderRadius: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.black,
    marginBottom: 16,
  },
  progressBar: {
    height: 12,
    borderRadius: 6,
    backgroundColor: "rgba(0,0,0,0.1)",
    marginBottom: 8,
  },
  progressText: {
    fontSize: 14,
    color: Colors.black,
    fontWeight: "600",
  },
  statsGrid: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingVertical: 12,
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: "rgba(0,0,0,0.1)",
  },
  statValue: {
    fontSize: 28,
    fontWeight: "800",
    color: Colors.black,
  },
  statLabel: {
    fontSize: 13,
    color: Colors.black,
    marginTop: 4,
    opacity: 0.7,
  },
  badgesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  badge: {
    backgroundColor: Colors.yellow,
    borderRadius: 20,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  badgeText: {
    color: Colors.black,
    fontSize: 14,
    fontWeight: "700",
  },
  noBadgesText: {
    fontSize: 15,
    color: Colors.black,
    opacity: 0.6,
    textAlign: "center",
    paddingVertical: 12,
  },
  actionsContainer: {
    gap: 12,
    marginTop: 8,
  },
  primaryButton: {
    backgroundColor: Colors.black,
    borderRadius: 12,
    paddingVertical: 4,
  },
  primaryButtonLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
  logoutButton: {
    borderColor: Colors.yellow,
    borderWidth: 2,
    borderRadius: 12,
    paddingVertical: 4,
  },
  logoutButtonLabel: {
    color: Colors.yellow,
    fontSize: 16,
    fontWeight: "700",
  },
});
