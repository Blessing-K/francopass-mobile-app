import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Button, Card } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, commonStyles } from "../../constants/styles";
import { AiScoreResult, analyzeAudioWithGemini } from "../../utils/gemini";

export default function AIFeedbackScreen() {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingObj, setRecordingObj] = useState<any>(null);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [playbackSound, setPlaybackSound] = useState<any>(null);
  const [feedback, setFeedback] = useState<AiScoreResult | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const startRecording = async () => {
    try {
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert("Permission Denied", "Microphone access is required.");
        return;
      }

      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const recording = new Audio.Recording();
      await recording.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );
      await recording.startAsync();

      setRecordingObj(recording);
      setIsRecording(true);
      setFeedback(null); // Clear previous feedback
    } catch (err) {
      console.error("Failed to start recording:", err);
      Alert.alert("Error", "Could not start recording");
    }
  };

  const stopRecording = async () => {
    if (!recordingObj) return;

    try {
      await recordingObj.stopAndUnloadAsync();
      const uri = recordingObj.getURI();

      setIsRecording(false);
      setRecordingUri(uri);
      setRecordingObj(null);
    } catch (err) {
      console.error("Failed to stop recording:", err);
      Alert.alert("Error", "Could not stop recording");
    }
  };

  const playRecording = async () => {
    if (!recordingUri) return;

    try {
      const { sound } = await Audio.Sound.createAsync({ uri: recordingUri });
      setPlaybackSound(sound);
      await sound.playAsync();

      sound.setOnPlaybackStatusUpdate((status: any) => {
        if (status.isLoaded && status.didJustFinish) {
          sound.unloadAsync();
          setPlaybackSound(null);
        }
      });
    } catch (err) {
      console.error("Failed to play recording:", err);
      Alert.alert("Error", "Could not play recording");
    }
  };

  const analyzeRecording = async () => {
    if (!recordingUri) return;

    try {
      setAnalyzing(true);

      const base64 = await FileSystem.readAsStringAsync(recordingUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      const result = await analyzeAudioWithGemini(base64);
      setFeedback(result);
    } catch (err) {
      console.error("Failed to analyze recording:", err);
      Alert.alert("Error", "Could not analyze recording");
    } finally {
      setAnalyzing(false);
    }
  };

  const recordAgain = () => {
    setRecordingUri(null);
    setFeedback(null);
    if (playbackSound) {
      playbackSound.unloadAsync();
      setPlaybackSound(null);
    }
  };

  return (
    <SafeAreaView style={commonStyles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {!feedback && (
          <>
            <Text style={commonStyles.title}>AI Feedback</Text>
            <Text style={commonStyles.text}>
              Record yourself speaking French and get instant AI-powered
              feedback on your pronunciation, fluency, and grammar.
            </Text>
          </>
        )}

        {!feedback && (
          <Card style={styles.card}>
            <Card.Content>
              {!recordingUri && !isRecording && (
                <Button
                  mode="contained"
                  onPress={startRecording}
                  style={{ backgroundColor: Colors.yellow }}
                  labelStyle={{ color: Colors.black, fontWeight: "700" }}
                  icon="microphone"
                >
                  Start Recording
                </Button>
              )}

              {isRecording && (
                <>
                  <View style={styles.recordingIndicator}>
                    <View style={styles.recordingDot} />
                    <Text style={styles.recordingText}>Recording...</Text>
                  </View>
                  <Button
                    mode="contained"
                    onPress={stopRecording}
                    style={{ backgroundColor: Colors.yellow, marginTop: 16 }}
                    labelStyle={{ color: Colors.black, fontWeight: "700" }}
                    icon="stop"
                  >
                    Stop Recording
                  </Button>
                </>
              )}

              {recordingUri && (
                <View style={{ gap: 12 }}>
                  <Text style={styles.successText}>✓ Recording captured!</Text>
                  <Button
                    mode="contained"
                    onPress={playRecording}
                    disabled={analyzing}
                    style={{ backgroundColor: Colors.yellow }}
                    labelStyle={{ color: Colors.black, fontWeight: "700" }}
                    icon="play"
                  >
                    Play Recording
                  </Button>
                  <Button
                    mode="contained"
                    onPress={analyzeRecording}
                    disabled={analyzing}
                    style={{ backgroundColor: Colors.black }}
                    labelStyle={{ color: Colors.yellow, fontWeight: "700" }}
                    icon="brain"
                  >
                    {analyzing ? "Analyzing..." : "Analyze with AI"}
                  </Button>
                  <Button
                    mode="outlined"
                    onPress={recordAgain}
                    disabled={analyzing}
                    style={{ borderColor: Colors.yellow }}
                    labelStyle={{ color: Colors.black }}
                    icon="refresh"
                  >
                    Record Again
                  </Button>
                </View>
              )}

              {analyzing && (
                <View style={styles.analyzingContainer}>
                  <ActivityIndicator size="large" color={Colors.yellow} />
                  <Text style={styles.analyzingText}>
                    Analyzing your pronunciation...
                  </Text>
                </View>
              )}
            </Card.Content>
          </Card>
        )}

        {feedback && (
          <Card style={styles.feedbackCard}>
            <Card.Content>
              <Text style={styles.feedbackTitle}>AI Feedback Results 🎯</Text>

              <View style={styles.scoreContainer}>
                <View style={styles.scoreItem}>
                  <Text style={styles.scoreLabel}>Pronunciation</Text>
                  <Text style={styles.scoreValue}>
                    {feedback.score?.pronunciation ?? "N/A"}/100
                  </Text>
                </View>

                <View style={styles.scoreItem}>
                  <Text style={styles.scoreLabel}>Fluency</Text>
                  <Text style={styles.scoreValue}>
                    {feedback.score?.fluency ?? "N/A"}/100
                  </Text>
                </View>

                <View style={styles.scoreItem}>
                  <Text style={styles.scoreLabel}>Grammar</Text>
                  <Text style={styles.scoreValue}>
                    {feedback.score?.grammar ?? "N/A"}/100
                  </Text>
                </View>
              </View>

              {feedback.suggestions && feedback.suggestions.length > 0 && (
                <View style={styles.suggestionsContainer}>
                  <Text style={styles.suggestionsTitle}>💡 Suggestions:</Text>
                  {feedback.suggestions.map((suggestion, index) => (
                    <Text key={index} style={styles.suggestionText}>
                      • {suggestion}
                    </Text>
                  ))}
                </View>
              )}

              <Button
                mode="contained"
                onPress={recordAgain}
                style={{ backgroundColor: Colors.yellow, marginTop: 16 }}
                labelStyle={{ color: Colors.black, fontWeight: "800" }}
                icon="refresh"
              >
                Try Another Recording
              </Button>
            </Card.Content>
          </Card>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: 20,
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  card: {
    width: "100%",
    marginVertical: 20,
    backgroundColor: Colors.white,
    elevation: 4,
    borderRadius: 16,
    paddingVertical: 12,
  },
  recordingIndicator: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
    gap: 8,
  },
  recordingDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#FF0000",
  },
  recordingText: {
    fontSize: 18,
    fontWeight: "600",
    color: Colors.black,
  },
  successText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#22C55E",
    textAlign: "center",
    marginBottom: 8,
  },
  analyzingContainer: {
    alignItems: "center",
    gap: 12,
    paddingVertical: 20,
  },
  analyzingText: {
    fontSize: 16,
    fontWeight: "600",
    color: Colors.black,
  },
  feedbackCard: {
    width: "100%",
    backgroundColor: Colors.white,
    elevation: 4,
    borderRadius: 16,
    marginBottom: 20,
  },
  feedbackTitle: {
    fontSize: 22,
    fontWeight: "700",
    marginBottom: 20,
    color: Colors.black,
    textAlign: "center",
  },
  scoreContainer: {
    flexDirection: "row",
    justifyContent: "space-around",
    marginBottom: 20,
    gap: 12,
  },
  scoreItem: {
    flex: 1,
    backgroundColor: Colors.cream,
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  scoreLabel: {
    fontSize: 14,
    color: Colors.black,
    fontWeight: "600",
    marginBottom: 8,
  },
  scoreValue: {
    fontSize: 24,
    fontWeight: "700",
    color: Colors.yellow,
  },
  suggestionsContainer: {
    backgroundColor: Colors.cream,
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
  },
  suggestionsTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 12,
    color: Colors.black,
  },
  suggestionText: {
    fontSize: 15,
    marginBottom: 8,
    color: Colors.black,
    lineHeight: 22,
  },
});
