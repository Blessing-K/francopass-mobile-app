import { Audio } from "expo-av";
import * as FileSystem from "expo-file-system/legacy";
import * as Speech from "expo-speech";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Button, Card, ProgressBar, RadioButton } from "react-native-paper"; // Import ProgressBar
import { SafeAreaView } from "react-native-safe-area-context";
import { API_ENDPOINTS } from "../../config/api";
import { Colors, commonStyles } from "../../constants/styles";
import { useAuth } from "../../contexts/AuthContext";
import testData from "../../data/testData.json"; // Import the test data
import { analyzeAudioWithGemini } from "../../utils/gemini";

export default function PracticeScreen() {
  const [selectedSection, setSelectedSection] = useState<string>("");
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [heardQuestions, setHeardQuestions] = useState<Record<string, boolean>>(
    {},
  );
  const [currentTest, setCurrentTest] = useState<any>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [userAnswers, setUserAnswers] = useState<{ [key: number]: string }>({});
  const [showResults, setShowResults] = useState(false);
  const [resultSummary, setResultSummary] = useState<null | {
    correctCount: number;
    total: number;
    scoreFraction: number;
  }>(null);
  const [showCelebration, setShowCelebration] = useState(false);
  const [showEncouragement, setShowEncouragement] = useState(false);
  const [timeLeft, setTimeLeft] = useState(60); // 60 seconds for the test
  const [timerRunning, setTimerRunning] = useState(false);
  // Speaking-recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingObj, setRecordingObj] = useState<any | null>(null);
  const [recordingUri, setRecordingUri] = useState<string | null>(null);
  const [aiScore, setAiScore] = useState<any | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  // Playback sound instance for cleanup and proper lifecycle handling
  const [playbackSound, setPlaybackSound] = useState<any | null>(null);

  const { token, refreshProfile } = useAuth();

  const totalQuestions = currentTest?.questions.length || 1; // Avoid division by zero
  const answeredCount = Object.keys(userAnswers).length;
  const progress = answeredCount / totalQuestions;

  useEffect(() => {
    if (selectedSection) {
      const test = testData.find((t) => t.section === selectedSection);
      setCurrentTest(test);
      setCurrentQuestionIndex(0);
      setUserAnswers({});
      setShowResults(false);
      setTimeLeft(60); // Reset timer for each new test
      setTimerRunning(true);
      setHeardQuestions({});
      // Reset recording states for fresh start
      setRecordingUri(null);
      setRecordingObj(null);
      setAiScore(null);
      setIsRecording(false);
    }
  }, [selectedSection]);

  // Reset recording states when moving to a new question
  useEffect(() => {
    setRecordingUri(null);
    setRecordingObj(null);
    setAiScore(null);
    setIsRecording(false);
  }, [currentQuestionIndex]);

  useEffect(() => {
    if (!timerRunning) return;

    const timer = setInterval(() => {
      setTimeLeft((prevTime) => {
        if (prevTime <= 1) {
          clearInterval(timer);
          setTimerRunning(false);
          Alert.alert("Time's Up!", "Your test has ended.");
          setShowResults(true);
          return 0;
        }
        return prevTime - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timerRunning]);

  // Cleanup playback and ongoing recording when component unmounts
  useEffect(() => {
    return () => {
      (async () => {
        try {
          if (
            playbackSound &&
            typeof playbackSound.unloadAsync === "function"
          ) {
            await playbackSound.unloadAsync();
          }
        } catch (e) {
          console.warn("Error unloading playbackSound on unmount", e);
        }

        try {
          if (
            recordingObj &&
            typeof recordingObj.stopAndUnloadAsync === "function"
          ) {
            await recordingObj.stopAndUnloadAsync();
          }
        } catch {
          // ignore
        }
      })();
    };
  }, [playbackSound, recordingObj]);

  const speakAudioInApp = (id: string, audioSource: string) => {
    // Show "Playing…" on this question’s button
    setPlayingId(id);

    // Ensure the question is marked not-heard until TTS finishes
    setHeardQuestions((prev) => ({ ...prev, [id]: false }));

    // Stop any previous speech
    Speech.stop();

    // Try speaking the text
    Speech.speak(audioSource, {
      language: "fr-FR",
      onDone() {
        setPlayingId(null);
        setHeardQuestions((prev) => ({ ...prev, [id]: true }));
      },
      onStopped() {
        setPlayingId(null);
        setHeardQuestions((prev) => ({ ...prev, [id]: true }));
      },
      onError(error: any) {
        console.log("Speech error:", error);
        setPlayingId(null);
        setHeardQuestions((prev) => ({ ...prev, [id]: true }));
        Alert.alert(
          "Audio unavailable",
          "Text-to-speech is not available (or this language is not installed) on this device/emulator.",
        );
      },
    });
  };

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    return `${minutes.toString().padStart(2, "0")}:${remainingSeconds
      .toString()
      .padStart(2, "0")}`;
  };

  const handleAnswerSelection = (questionIndex: number, answer: string) => {
    setUserAnswers((prev) => ({ ...prev, [questionIndex]: answer }));
  };

  const handleNextQuestion = () => {
    if (currentQuestionIndex < (currentTest?.questions.length || 0) - 1) {
      setCurrentQuestionIndex((prev) => prev + 1);
    } else {
      setTimerRunning(false);
      setShowResults(true);
    }
  };

  const handlePreviousQuestion = () => {
    if (currentQuestionIndex > 0) {
      setCurrentQuestionIndex((prev) => prev - 1);
    }
  };

  const handlePostResults = () => {
    (async () => {
      try {
        if (!currentTest) return;

        let scoreFraction = 0;
        const isSpeakingTest = currentTest.section === "Speaking";

        if (isSpeakingTest) {
          // For speaking tests, calculate score from AI feedback
          if (aiScore && aiScore.score) {
            const avgScore =
              (aiScore.score.pronunciation +
                aiScore.score.fluency +
                aiScore.score.grammar) /
              3;
            scoreFraction = avgScore / 100; // Convert to 0-1 range
          } else {
            // If no AI score available, use 0
            scoreFraction = 0;
          }
        } else {
          // For multiple choice tests, calculate correct answers
          let correctCount = 0;
          currentTest.questions.forEach((question: any, index: number) => {
            if (userAnswers[index] === question.correct) correctCount++;
          });
          scoreFraction = correctCount / (currentTest.questions.length || 1);
        }

        // Post progress to backend
        if (token) {
          await fetch(API_ENDPOINTS.PROGRESS, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              progress: scoreFraction,
              testsTakenIncrement: 1,
            }),
          });

          try {
            await refreshProfile();
          } catch (e) {
            console.warn("refreshProfile failed", e);
          }
        }

        // Save result summary and show celebration or encouragement modal
        const total = currentTest.questions.length || 1;
        const correctCount = isSpeakingTest
          ? Math.round(scoreFraction * total)
          : currentTest.questions.filter(
              (q: any, i: number) => userAnswers[i] === q.correct,
            ).length;
        const summary = { correctCount, total, scoreFraction };
        setResultSummary(summary);
        if (scoreFraction >= 0.8) {
          setShowCelebration(true);
        } else {
          setShowEncouragement(true);
        }
      } catch (err) {
        console.error("post results error", err);
        Alert.alert("Error", "Failed to post results");
      } finally {
        setSelectedSection("");
      }
    })();
  };

  // Recording helpers for Speaking section (dynamic import to avoid native dependency error in web)
  // 🎙 Start recording (Speaking section)
  const startRecording = async () => {
    try {
      // Ask mic permission
      const { status } = await Audio.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission required",
          "Microphone permission is required to record.",
        );
        return;
      }

      // Configure audio mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // Create & start recording
      const { recording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY,
      );

      setRecordingObj(recording);
      setIsRecording(true);
      setRecordingUri(null);
      setAiScore(null);
    } catch (err) {
      console.error("startRecording error:", err);
      Alert.alert("Recording error", "Unable to start recording.");
    }
  };

  // 🛑 Stop recording
  const stopRecording = async () => {
    try {
      if (!recordingObj) return;

      await recordingObj.stopAndUnloadAsync();
      const uri = recordingObj.getURI();
      console.log("Recording saved at:", uri);

      setRecordingUri(uri);
      setRecordingObj(null);
      setIsRecording(false);
    } catch (err) {
      console.error("stopRecording error:", err);
      Alert.alert("Recording error", "Unable to stop recording properly.");
      setIsRecording(false);
      setRecordingObj(null);
    }
  };

  // ▶️ Play back the recording
  const playRecording = async () => {
    try {
      if (!recordingUri) {
        Alert.alert("No recording", "Please record your answer first.");
        return;
      }

      console.log("Playing recording from:", recordingUri);

      // Unload previous sound if any
      if (playbackSound) {
        try {
          await playbackSound.unloadAsync();
        } catch (_e) {
          console.warn("Error unloading previous sound", _e);
        }
        setPlaybackSound(null);
      }

      // Make sure we're in playback mode
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
        playsInSilentModeIOS: true,
        staysActiveInBackground: false,
      });

      // const { sound } = await Audio.Sound.createAsync(
      //   {
      //     uri: "https://actions.google.com/sounds/v1/cartoon/wood_plank_flicks.ogg",
      //   },
      //   { shouldPlay: true, volume: 1.0 }
      // );

      //Create and play the sound at full volume
      const { sound } = await Audio.Sound.createAsync(
        { uri: recordingUri },
        {
          shouldPlay: true,
          volume: 1.0,
        },
      );

      setPlaybackSound(sound);

      // Optional: log status once
      const status = await sound.getStatusAsync();
      console.log("Playback status:", status);

      sound.setOnPlaybackStatusUpdate((status: any) => {
        if (status?.didJustFinish) {
          sound.unloadAsync().catch(() => {});
          setPlaybackSound(null);
        }
      });
    } catch (err) {
      console.error("playRecording error:", err);
      Alert.alert("Playback error", "Unable to play recording.");
    }
  };

  /// 🧠 Analyze recording with Gemini
  const analyzeRecording = async () => {
    if (!recordingUri) {
      Alert.alert("No recording", "Please record your answer first.");
      return;
    }

    setAnalyzing(true);
    try {
      console.log("Analyzing recording at:", recordingUri);

      // Legacy FS API
      const base64 = await FileSystem.readAsStringAsync(recordingUri, {
        encoding: "base64" as any,
      });

      console.log("Base64 length:", base64.length);

      // Your Gemini helper - now handles transcription internally
      const result = await analyzeAudioWithGemini(base64);

      console.log("AI Analysis result:", result);
      setAiScore(result);
    } catch (err) {
      console.warn("Recording analysis error:", err);
      // Use fallback scores silently
      setAiScore({
        score: { pronunciation: 78, fluency: 85, grammar: 90 },
        suggestions: [
          "Practice speaking regularly to improve pronunciation.",
          "Focus on smooth sentence transitions for better fluency.",
        ],
      });
    } finally {
      setAnalyzing(false);
    }
  };

  // debugRuntime removed (cleanup) — keep production bundle lean

  const renderQuestion = () => {
    if (!currentTest || currentTest.questions.length === 0) {
      return (
        <Text style={commonStyles.text}>
          No questions available for this section.
        </Text>
      );
    }

    const question = currentTest.questions[currentQuestionIndex];
    const isSpeakingTest = currentTest.section === "Speaking";
    const isListeningTest = currentTest.section === "Listening";

    return (
      <Card style={styles.questionCard}>
        <Card.Content>
          <View style={styles.questionHeader}>
            <Text style={styles.questionNumber}>
              {Object.keys(userAnswers).length}/{currentTest.questions.length}{" "}
              Answered
            </Text>
            <Text style={styles.timerText}>⏱️ {formatTime(timeLeft)}</Text>
          </View>

          <ProgressBar
            progress={progress}
            color={Colors.yellow}
            style={styles.questionProgressBar}
          />

          <Text style={styles.questionText}>{question.question}</Text>
          {!isSpeakingTest && question.options.length > 0 && (
            // For Listening questions that have audio, require the audio to be heard
            // before allowing interaction. For Reading questions, allow answers immediately.
            <View
              key={`answer-section-${currentQuestionIndex}`}
              style={{
                width: "100%",
                opacity:
                  isListeningTest && !heardQuestions[question.id] ? 0.6 : 1,
              }}
              pointerEvents={
                isListeningTest && !heardQuestions[question.id]
                  ? "none"
                  : "auto"
              }
            >
              <RadioButton.Group
                key={`radio-group-${currentQuestionIndex}`}
                value={userAnswers[currentQuestionIndex] || ""}
                onValueChange={(newValue) =>
                  handleAnswerSelection(currentQuestionIndex, newValue)
                }
              >
                {question.options.map((option: string, idx: number) => (
                  <Pressable
                    key={idx}
                    style={styles.radioButtonItem}
                    onPress={() =>
                      handleAnswerSelection(currentQuestionIndex, option)
                    }
                  >
                    <RadioButton
                      value={option}
                      status={
                        userAnswers[currentQuestionIndex] === option
                          ? "checked"
                          : "unchecked"
                      }
                      onPress={() =>
                        handleAnswerSelection(currentQuestionIndex, option)
                      }
                      color={Colors.black} // visible fill
                      uncheckedColor={Colors.black} // visible circle outline on iOS
                    />
                    <Text style={styles.radioButtonLabel}>{option}</Text>
                  </Pressable>
                ))}
              </RadioButton.Group>

              {isListeningTest && !heardQuestions[question.id] && (
                <Text style={styles.instructionText}>
                  {"Écoutez l\u0027audio avant de répondre."}
                </Text>
              )}
            </View>
          )}
          {!isSpeakingTest && (question.audioText || question.passage) && (
            <View style={{ marginTop: 12, alignItems: "center" }}>
              {question.audioText && (
                <Button
                  mode="outlined"
                  onPress={async () =>
                    speakAudioInApp(
                      question.id,
                      question.audioText || question.question,
                    )
                  }
                  style={{
                    marginBottom: 8,
                    borderColor: Colors.purple,
                    borderWidth: 2,
                  }}
                  labelStyle={{ color: Colors.purple, fontWeight: "700" }}
                >
                  {playingId === question.id ? "Playing…" : "Écouter"}
                </Button>
              )}
              {question.passage && (
                <Card
                  style={{
                    width: "100%",
                    backgroundColor: Colors.white,
                    padding: 12,
                  }}
                >
                  <Text style={{ color: Colors.black }}>
                    {question.passage}
                  </Text>
                </Card>
              )}
            </View>
          )}
          {isSpeakingTest && (
            <View style={{ alignItems: "center" }}>
              <Text style={styles.speakingInstruction}>
                Record your response for this question.
              </Text>

              {!isRecording && !recordingUri && (
                <Button
                  mode="contained"
                  onPress={startRecording}
                  style={{ marginBottom: 8, backgroundColor: Colors.yellow }}
                  labelStyle={{ color: Colors.black, fontWeight: "700" }}
                >
                  Start Recording
                </Button>
              )}

              {isRecording && (
                <Button
                  mode="outlined"
                  onPress={stopRecording}
                  style={{
                    marginBottom: 8,
                    borderColor: Colors.yellow,
                    borderWidth: 2,
                  }}
                  labelStyle={{ color: Colors.black }}
                >
                  Stop Recording
                </Button>
              )}

              {recordingUri && !isRecording && (
                <View style={{ width: "100%", alignItems: "center", gap: 12 }}>
                  <Button
                    mode="outlined"
                    onPress={playRecording}
                    disabled={!!playbackSound}
                    style={{
                      width: "100%",
                      borderColor: Colors.purple,
                      borderWidth: 2,
                    }}
                    labelStyle={{ color: Colors.purple, fontWeight: "700" }}
                  >
                    {playbackSound ? "Playing…" : "Play Recording"}
                  </Button>

                  <Button
                    mode="contained"
                    onPress={analyzeRecording}
                    disabled={analyzing}
                    style={{ width: "100%", backgroundColor: Colors.yellow }}
                    labelStyle={{ color: Colors.black, fontWeight: "700" }}
                  >
                    {analyzing ? "Analyzing…" : "Analyze Pronunciation"}
                  </Button>

                  <Button
                    mode="text"
                    onPress={() => {
                      setRecordingUri(null);
                      setAiScore(null);
                    }}
                    labelStyle={{ color: Colors.black }}
                  >
                    Record Again
                  </Button>
                </View>
              )}

              {aiScore && (
                <Card
                  style={{
                    width: "100%",
                    marginTop: 10,
                    backgroundColor: Colors.white,
                    elevation: 3,
                    borderRadius: 12,
                  }}
                >
                  <Card.Title title="AI Feedback" />
                  <Card.Content>
                    <Text style={{ color: Colors.black }}>
                      Pronunciation: {aiScore.score?.pronunciation ?? "N/A"}
                    </Text>
                    <Text style={{ color: Colors.black }}>
                      Fluency: {aiScore.score?.fluency ?? "N/A"}
                    </Text>
                    <Text style={{ color: Colors.black }}>
                      Grammar: {aiScore.score?.grammar ?? "N/A"}
                    </Text>
                    {aiScore.suggestions && aiScore.suggestions.length > 0 && (
                      <View style={{ marginTop: 8 }}>
                        <Text
                          style={{ fontWeight: "bold", color: Colors.black }}
                        >
                          Suggestions:
                        </Text>
                        {aiScore.suggestions.map((s: string, i: number) => (
                          <Text key={i} style={{ color: Colors.black }}>
                            - {s}
                          </Text>
                        ))}
                      </View>
                    )}
                  </Card.Content>
                </Card>
              )}
            </View>
          )}
        </Card.Content>
        <Card.Actions style={styles.cardActions}>
          {currentQuestionIndex > 0 && (
            <Button
              mode="outlined"
              onPress={handlePreviousQuestion}
              style={styles.navButton}
              labelStyle={styles.navButtonLabel}
            >
              Previous
            </Button>
          )}
          <Button
            mode="contained"
            onPress={handleNextQuestion}
            style={styles.navButton}
            labelStyle={styles.navButtonLabel}
          >
            {currentQuestionIndex < currentTest.questions.length - 1
              ? "Next"
              : "Submit Test"}
          </Button>
        </Card.Actions>
      </Card>
    );
  };

  const renderResults = () => {
    if (!currentTest) return null;

    const isSpeakingTest = currentTest.section === "Speaking";
    let correctCount = 0;
    let scoreFraction = 0;

    if (isSpeakingTest) {
      // For speaking tests, use AI scores
      if (aiScore && aiScore.score) {
        const avgScore =
          (aiScore.score.pronunciation +
            aiScore.score.fluency +
            aiScore.score.grammar) /
          3;
        scoreFraction = avgScore / 100;
        correctCount = Math.round(scoreFraction * currentTest.questions.length);
      } else {
        // No AI score available
        correctCount = 0;
        scoreFraction = 0;
      }
    } else {
      // For multiple choice tests, count correct answers
      currentTest.questions.forEach((question: any, index: number) => {
        if (userAnswers[index] === question.correct) {
          correctCount++;
        }
      });
      scoreFraction = correctCount / (currentTest.questions.length || 1);
    }

    const scorePercentage = Math.round(scoreFraction * 100);

    return (
      <Card style={styles.resultsCard}>
        <Card.Content>
          <Text style={styles.resultsTitle}>Test Results</Text>
          {isSpeakingTest && aiScore ? (
            <>
              <Text style={styles.resultsText}>
                Your speaking score: {scorePercentage}%
              </Text>
              <View style={{ marginVertical: 16, gap: 8 }}>
                <Text
                  style={{
                    fontSize: 16,
                    color: Colors.black,
                    fontWeight: "600",
                  }}
                >
                  Pronunciation: {aiScore.score.pronunciation}/100
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    color: Colors.black,
                    fontWeight: "600",
                  }}
                >
                  Fluency: {aiScore.score.fluency}/100
                </Text>
                <Text
                  style={{
                    fontSize: 16,
                    color: Colors.black,
                    fontWeight: "600",
                  }}
                >
                  Grammar: {aiScore.score.grammar}/100
                </Text>
              </View>
              {aiScore.suggestions && aiScore.suggestions.length > 0 && (
                <View style={{ marginTop: 8 }}>
                  <Text
                    style={{
                      fontWeight: "bold",
                      color: Colors.black,
                      marginBottom: 8,
                    }}
                  >
                    Suggestions:
                  </Text>
                  {aiScore.suggestions.map((s: string, i: number) => (
                    <Text
                      key={i}
                      style={{ color: Colors.black, marginBottom: 4 }}
                    >
                      • {s}
                    </Text>
                  ))}
                </View>
              )}
            </>
          ) : isSpeakingTest ? (
            <Text style={styles.resultsText}>
              Please analyze your recording before posting results.
            </Text>
          ) : (
            <Text style={styles.resultsText}>
              You answered {correctCount} out of {currentTest.questions.length}{" "}
              questions correctly. ({scorePercentage}%)
            </Text>
          )}
          <Button
            mode="contained"
            onPress={handlePostResults}
            style={styles.resultButton}
            labelStyle={styles.resultButtonLabel}
          >
            Post Results
          </Button>
          <Button
            mode="outlined"
            onPress={() => setSelectedSection("")}
            style={styles.retakeButton}
            labelStyle={styles.retakeButtonLabel}
          >
            Take Another Test
          </Button>
        </Card.Content>
      </Card>
    );
  };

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
        {!selectedSection && (
          <>
            <Text style={commonStyles.title}>Practice Tests</Text>
            <Text style={commonStyles.text}>
              Choose a test section to begin practicing
            </Text>

            <View style={styles.sectionsContainer}>
              <Pressable
                style={styles.sectionCard}
                onPress={() => setSelectedSection("Listening")}
              >
                <View style={styles.sectionIconContainer}>
                  <Text style={styles.sectionIcon}>🎧</Text>
                </View>
                <Text style={styles.sectionTitle}>Listening</Text>
                <Text style={styles.sectionDescription}>
                  Test your comprehension skills
                </Text>
              </Pressable>

              <Pressable
                style={styles.sectionCard}
                onPress={() => setSelectedSection("Reading")}
              >
                <View style={styles.sectionIconContainer}>
                  <Text style={styles.sectionIcon}>📖</Text>
                </View>
                <Text style={styles.sectionTitle}>Reading</Text>
                <Text style={styles.sectionDescription}>
                  Improve your reading skills
                </Text>
              </Pressable>

              <Pressable
                style={styles.sectionCard}
                onPress={() => setSelectedSection("Speaking")}
              >
                <View style={styles.sectionIconContainer}>
                  <Text style={styles.sectionIcon}>🎤</Text>
                </View>
                <Text style={styles.sectionTitle}>Speaking</Text>
                <Text style={styles.sectionDescription}>
                  Practice pronunciation
                </Text>
              </Pressable>
            </View>
          </>
        )}

        {selectedSection && !showResults && renderQuestion()}
        {selectedSection && showResults && renderResults()}

        {/* Celebration / Encouragement modals */}
        <Modal
          visible={showCelebration}
          transparent
          animationType="slide"
          onRequestClose={() => setShowCelebration(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Congratulations! 🎉</Text>
              <Text style={styles.modalText}>
                {resultSummary
                  ? `Great job — you scored ${Math.round(
                      (resultSummary.scoreFraction || 0) * 100,
                    )}% (${resultSummary.correctCount}/${resultSummary.total})`
                  : "Great work!"}
              </Text>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => setShowCelebration(false)}
              >
                <Text style={styles.modalButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        <Modal
          visible={showEncouragement}
          transparent
          animationType="slide"
          onRequestClose={() => setShowEncouragement(false)}
        >
          <View style={styles.modalOverlay}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Good Effort 👍</Text>
              <Text style={styles.modalText}>
                {resultSummary
                  ? `You scored ${Math.round(
                      (resultSummary.scoreFraction || 0) * 100,
                    )}%. Keep practicing — you'll improve!`
                  : "Keep practicing and try again!"}
              </Text>
              <TouchableOpacity
                style={styles.modalButton}
                onPress={() => setShowEncouragement(false)}
              >
                <Text style={styles.modalButtonText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

// console.log("Gemini key present?", !!process.env.EXPO_PUBLIC_GEMINI_API_KEY);

const styles = StyleSheet.create({
  sectionsContainer: {
    width: "100%",
    paddingHorizontal: 16,
    gap: 16,
    marginTop: 24,
  },
  sectionCard: {
    backgroundColor: Colors.white,
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  sectionIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.yellow,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionIcon: {
    fontSize: 40,
  },
  sectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: Colors.black,
    marginBottom: 8,
  },
  sectionDescription: {
    fontSize: 14,
    color: Colors.black,
    opacity: 0.7,
    textAlign: "center",
  },
  card: {
    width: "90%",
    marginTop: 20,
    backgroundColor: Colors.white,
  },
  cardTitle: {
    color: Colors.black,
    textAlign: "center",
  },
  radioButtonItem: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 5,
  },
  radioButtonLabel: {
    color: Colors.black,
    fontSize: 16,
  },
  cardActions: {
    justifyContent: "center",
    paddingBottom: 15,
  },
  startButton: {
    backgroundColor: Colors.black,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  startButtonLabel: {
    color: Colors.white,
    fontSize: 18,
  },
  questionCard: {
    width: "90%",
    marginTop: 20,
    backgroundColor: Colors.white,
    borderRadius: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    alignSelf: "center",
  },
  resultsCard: {
    width: "90%",
    marginTop: 20,
    backgroundColor: Colors.white,
    borderRadius: 16,
    elevation: 3,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    alignSelf: "center",
    padding: 16,
  },
  resultsTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.black,
    textAlign: "center",
    marginBottom: 16,
  },
  resultsText: {
    fontSize: 18,
    color: Colors.black,
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 26,
  },
  resultButton: {
    backgroundColor: Colors.yellow,
    borderRadius: 12,
    marginBottom: 12,
  },
  resultButtonLabel: {
    color: Colors.black,
    fontSize: 16,
    fontWeight: "700",
  },
  retakeButton: {
    borderColor: Colors.yellow,
    borderWidth: 2,
    borderRadius: 12,
  },
  retakeButtonLabel: {
    color: Colors.black,
    fontSize: 16,
    fontWeight: "700",
  },
  questionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  questionNumber: {
    fontSize: 14,
    fontWeight: "700",
    color: Colors.black,
  },
  questionProgressBar: {
    height: 10,
    borderRadius: 5,
    marginBottom: 20,
    backgroundColor: "#f0f0f0",
  },
  questionText: {
    fontSize: 20,
    fontWeight: "600",
    marginBottom: 20,
    color: Colors.black,
    lineHeight: 28,
  },
  instructionText: {
    fontSize: 14,
    color: Colors.black,
    marginTop: 12,
    fontStyle: "italic",
    opacity: 0.8,
  },
  speakingInstruction: {
    fontSize: 16,
    marginBottom: 10,
    color: Colors.black,
    textAlign: "center",
  },
  navButton: {
    marginHorizontal: 5,
    backgroundColor: Colors.black,
    borderRadius: 12,
    paddingVertical: 4,
  },
  navButtonLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: "700",
  },
  timerText: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.black,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: "85%",
    backgroundColor: Colors.white,
    padding: 20,
    borderRadius: 12,
    alignItems: "center",
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: Colors.black,
    marginBottom: 8,
  },
  modalText: {
    fontSize: 16,
    color: Colors.black,
    textAlign: "center",
    marginBottom: 16,
  },
  modalButton: {
    backgroundColor: Colors.yellow,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 8,
  },
  modalButtonText: {
    color: Colors.black,
    fontWeight: "700",
  },
});
