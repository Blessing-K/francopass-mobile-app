import { useRouter } from "expo-router";
import React from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { Button, Card } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";

import { Colors, commonStyles } from "../../constants/styles";
import { useAuth } from "../../contexts/AuthContext";

export default function DashboardScreen() {
  const router = useRouter();
  const { user, token } = useAuth();

  // User context is automatically updated by refreshProfile() calls from Practice/Vocabulary screens
  // No need to refresh on focus to avoid infinite loops

  if (!token) {
    return (
      <SafeAreaView style={commonStyles.container}>
        <Text style={commonStyles.text}>You must sign in to view the app.</Text>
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

  const profile: any = user as any;
  const testsTaken = profile?.testsTaken ?? 0;
  const avgScore = Math.round(profile?.avgScore ?? 0);
  const vocabLearned = profile?.vocabWordsLearned ?? 0;
  const userLevel = profile?.level || "—";

  return (
    <SafeAreaView style={[commonStyles.container, { padding: 0 }]}>
      <ScrollView
        scrollEnabled={true}
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 20,
          paddingBottom: 40,
        }}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.header}>
          <Text style={styles.welcomeText}>Welcome Back</Text>
          <Text style={styles.usernameText}>
            {profile?.name || profile?.username || "User"}
          </Text>
        </View>

        {/* Summary Card with Stats */}
        <Card style={[styles.card, styles.summaryCard]}>
          <Card.Content>
            <Text style={styles.cardTitle}>Your Progress Summary</Text>
            <Text style={styles.levelBadge}>{userLevel}</Text>
            <View style={styles.statsGrid}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{testsTaken}</Text>
                <Text style={styles.statLabel}>Tests</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{avgScore}%</Text>
                <Text style={styles.statLabel}>Avg Score</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{vocabLearned}</Text>
                <Text style={styles.statLabel}>Vocab</Text>
              </View>
            </View>
          </Card.Content>
        </Card>

        {/* Today's Challenge / Quick Start */}
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.cardTitle}>Today&apos;s Challenge</Text>
            <Text style={styles.challengeText}>
              Keep your streak going! Complete a practice test or learn new
              vocabulary.
            </Text>
            <View style={styles.actionsRow}>
              <Button
                mode="contained"
                onPress={() => router.push("/(tabs)/practice")}
                style={styles.primaryButton}
                labelStyle={styles.primaryButtonLabel}
              >
                Start Practice
              </Button>
              <Button
                mode="outlined"
                onPress={() => router.push("/(tabs)/vocabulary")}
                style={styles.secondaryButton}
                labelStyle={styles.secondaryButtonLabel}
              >
                Learn Vocab
              </Button>
            </View>
          </Card.Content>
        </Card>

        {/* Quick Links */}
        <Card style={styles.card}>
          <Card.Content>
            <Text style={styles.cardTitle}>Quick Links</Text>
            <View style={styles.quickLinksRow}>
              <Button
                mode="text"
                onPress={() => router.push("/(tabs)/video-lessons")}
                style={styles.linkButton}
                labelStyle={styles.linkButtonLabel}
              >
                📹 Video Lessons
              </Button>
              <Button
                mode="text"
                onPress={() => router.push("/(tabs)/ai-feedback")}
                style={styles.linkButton}
                labelStyle={styles.linkButtonLabel}
              >
                🎤 AI Feedback
              </Button>
            </View>
          </Card.Content>
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 16,
    color: Colors.yellow,
    fontWeight: "600",
    marginBottom: 4,
  },
  usernameText: {
    fontSize: 28,
    color: Colors.white,
    fontWeight: "800",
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
  summaryCard: {
    backgroundColor: Colors.cream,
    borderLeftWidth: 6,
    borderLeftColor: Colors.yellow,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: Colors.black,
    marginBottom: 12,
  },
  levelBadge: {
    alignSelf: "flex-start",
    backgroundColor: Colors.black,
    color: Colors.yellow,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    fontSize: 14,
    fontWeight: "700",
    marginBottom: 16,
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
  challengeText: {
    fontSize: 15,
    color: Colors.black,
    marginBottom: 16,
    lineHeight: 22,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 12,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: Colors.black,
    borderRadius: 12,
  },
  primaryButtonLabel: {
    color: Colors.white,
    fontSize: 15,
    fontWeight: "700",
  },
  secondaryButton: {
    flex: 1,
    borderColor: Colors.black,
    borderWidth: 2,
    borderRadius: 12,
  },
  secondaryButtonLabel: {
    color: Colors.black,
    fontSize: 15,
    fontWeight: "700",
  },
  quickLinksRow: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  linkButton: {
    flex: 1,
  },
  linkButtonLabel: {
    color: Colors.black,
    fontSize: 14,
    fontWeight: "600",
  },
});
