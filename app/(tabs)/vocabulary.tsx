import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Button, Card, Chip } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { API_ENDPOINTS } from "../../config/api";
import { Colors, commonStyles } from "../../constants/styles";
import { useAuth } from "../../contexts/AuthContext";
import vocabData from "../../data/vocab.json";

type WordItem = {
  fr: string;
  en: string;
  learned: boolean;
};

export default function VocabularyScreen() {
  const { token, refreshProfile, user } = useAuth();
  const [theme] = useState<string>(vocabData.theme || "Vocabulary");
  const [words, setWords] = useState<WordItem[]>([]);
  const [initialLearnedCount, setInitialLearnedCount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [showAddWord, setShowAddWord] = useState(false);
  const [newWordFr, setNewWordFr] = useState("");
  const [newWordEn, setNewWordEn] = useState("");

  useEffect(() => {
    // Load vocabulary state from AsyncStorage (per user)
    const loadVocabulary = async () => {
      const userId = (user as any)?.id || (user as any)?._id || "default";
      const storageKey = `franco_vocab_${userId}`;

      try {
        const stored = await AsyncStorage.getItem(storageKey);
        if (stored) {
          const parsedWords = JSON.parse(stored);
          setWords(parsedWords);
          const alreadyLearned = parsedWords.filter(
            (w: WordItem) => w.learned,
          ).length;
          setInitialLearnedCount(alreadyLearned);
        } else {
          // First time - load from JSON with all learned:false
          const loadedWords = vocabData.words || [];
          setWords(loadedWords);
          setInitialLearnedCount(0);
        }
      } catch (e) {
        console.warn("Failed to load vocabulary state", e);
        setWords(vocabData.words || []);
        setInitialLearnedCount(0);
      }
    };

    if (user) {
      loadVocabulary();
    }
  }, [user]);

  const toggleLearned = async (index: number) => {
    const updatedWords = words.map((w, i) =>
      i === index ? { ...w, learned: !w.learned } : w,
    );
    setWords(updatedWords);

    // Save to AsyncStorage immediately
    const userId = (user as any)?.id || (user as any)?._id || "default";
    const storageKey = `franco_vocab_${userId}`;
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(updatedWords));
    } catch (e) {
      console.warn("Failed to save vocabulary state", e);
    }
  };

  const addCustomWord = async () => {
    if (!newWordFr.trim() || !newWordEn.trim()) {
      Alert.alert("Error", "Please enter both French and English words");
      return;
    }

    const newWord: WordItem = {
      fr: newWordFr.trim(),
      en: newWordEn.trim(),
      learned: false,
    };

    const updatedWords = [...words, newWord];
    setWords(updatedWords);
    setNewWordFr("");
    setNewWordEn("");
    setShowAddWord(false);

    // Save to AsyncStorage
    const userId = (user as any)?.id || (user as any)?._id || "default";
    const storageKey = `franco_vocab_${userId}`;
    try {
      await AsyncStorage.setItem(storageKey, JSON.stringify(updatedWords));
      Alert.alert("Success", `Added "${newWord.fr}" to your vocabulary!`);
    } catch (e) {
      console.warn("Failed to save custom word", e);
      Alert.alert("Error", "Failed to save word");
    }
  };

  const saveProgress = async () => {
    if (!token) {
      Alert.alert("Error", "Not authenticated");
      return;
    }

    setSaving(true);
    try {
      // Count only NEWLY marked words in this session
      const currentLearnedCount = words.filter((w) => w.learned).length;
      const newlyLearnedCount = currentLearnedCount - initialLearnedCount;

      if (newlyLearnedCount <= 0) {
        Alert.alert(
          "No Progress",
          "Please mark at least one NEW word as learned!",
        );
        setSaving(false);
        return;
      }

      // Compute a simple progress fraction: learned / total words
      const total = words.length || 1;
      const newProgress = Math.min(1, currentLearnedCount / total);

      // Post to backend: send only newly learned count
      const response = await fetch(API_ENDPOINTS.PROGRESS, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          progress: newProgress,
          vocabLearnedIncrement: newlyLearnedCount,
        }),
      });

      if (!response.ok) {
        throw new Error("Failed to save progress");
      }

      // Refresh local profile to reflect server-side progress
      try {
        await refreshProfile();
      } catch (e) {
        console.warn("refreshProfile failed", e);
      }

      // Update baseline for next save and persist to storage
      setInitialLearnedCount(currentLearnedCount);
      const userId = (user as any)?.id || (user as any)?._id || "default";
      const storageKey = `franco_vocab_${userId}`;
      try {
        await AsyncStorage.setItem(storageKey, JSON.stringify(words));
      } catch (e) {
        console.warn("Failed to save vocabulary state after progress", e);
      }

      Alert.alert(
        "Progress Saved! 🎉",
        `You've marked ${newlyLearnedCount} new word${
          newlyLearnedCount !== 1 ? "s" : ""
        } as learned.`,
      );

      // Don't reset words - keep the current state with custom words and learned status
    } catch (error) {
      console.error("Error saving progress:", error);
      Alert.alert("Error", "Failed to save progress. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const renderItem = ({ item, index }: { item: WordItem; index: number }) => (
    <Card style={styles.card} key={index}>
      <Card.Content style={styles.cardContent}>
        <View>
          <Text style={styles.frText}>{item.fr}</Text>
          <Text style={styles.enText}>{item.en}</Text>
        </View>
        <View style={styles.actions}>
          <Chip
            onPress={() => toggleLearned(index)}
            selected={item.learned}
            style={[
              styles.chip,
              item.learned ? styles.chipLearned : styles.chipNotLearned,
            ]}
            textStyle={{ color: Colors.purple, fontWeight: "700" }}
          >
            {item.learned ? "Learned" : "Mark Learned"}
          </Chip>
        </View>
      </Card.Content>
    </Card>
  );

  return (
    <SafeAreaView style={commonStyles.container}>
      <Text style={commonStyles.title}>Vocabulary — {theme}</Text>
      <Text style={commonStyles.text}>
        Study words and mark them as learned. Your progress will be saved to
        your profile.
      </Text>

      {/* Add Word Button */}
      {!showAddWord && (
        <Button
          mode="outlined"
          onPress={() => setShowAddWord(true)}
          style={styles.addButton}
          icon="plus"
        >
          Add Custom Word
        </Button>
      )}

      {/* Add Word Form */}
      {showAddWord && (
        <Card style={styles.addWordCard}>
          <Card.Content>
            <Text style={styles.addWordTitle}>Add New Word</Text>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>French:</Text>
              <TextInput
                style={styles.textInput}
                value={newWordFr}
                onChangeText={setNewWordFr}
                placeholder="Enter French word..."
                placeholderTextColor="#999"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.inputContainer}>
              <Text style={styles.inputLabel}>English:</Text>
              <TextInput
                style={styles.textInput}
                value={newWordEn}
                onChangeText={setNewWordEn}
                placeholder="Enter English translation..."
                placeholderTextColor="#999"
                autoCapitalize="none"
              />
            </View>
            <View style={styles.addWordActions}>
              <Button
                mode="contained"
                onPress={addCustomWord}
                style={styles.saveWordButton}
              >
                Add Word
              </Button>
              <Button
                mode="text"
                onPress={() => {
                  setShowAddWord(false);
                  setNewWordFr("");
                  setNewWordEn("");
                }}
              >
                Cancel
              </Button>
            </View>
          </Card.Content>
        </Card>
      )}

      <FlatList
        data={words}
        renderItem={renderItem}
        keyExtractor={(item, idx) => `${item.fr}-${idx}`}
        contentContainerStyle={{
          paddingVertical: 16,
          paddingBottom: 100,
        }}
      />

      <Button
        mode="contained"
        onPress={saveProgress}
        disabled={saving}
        style={styles.saveButton}
        labelStyle={styles.saveButtonLabel}
      >
        {saving ? "Saving..." : "Save Progress"}
      </Button>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  addButton: {
    marginVertical: 12,
    marginHorizontal: 16,
    borderColor: Colors.yellow,
    borderWidth: 2,
  },
  addWordCard: {
    marginBottom: 16,
    marginHorizontal: 16,
    backgroundColor: Colors.white,
  },
  addWordTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.black,
    marginBottom: 12,
  },
  inputContainer: {
    marginBottom: 12,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: Colors.black,
    marginBottom: 4,
  },
  textInput: {
    fontSize: 16,
    color: Colors.black,
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 8,
    padding: 12,
    backgroundColor: "#f5f5f5",
  },
  addWordActions: {
    flexDirection: "row",
    gap: 12,
    marginTop: 8,
  },
  saveWordButton: {
    flex: 1,
    backgroundColor: Colors.black,
  },
  card: {
    width: "100%",
    marginVertical: 10,
    marginHorizontal: 16,
    backgroundColor: Colors.white,
    elevation: 2,
    borderRadius: 12,
    maxWidth: 900,
    alignSelf: "center",
  },
  cardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
  },
  frText: {
    fontSize: 18,
    color: Colors.black,
    fontWeight: "700",
    marginBottom: 6,
  },
  enText: {
    fontSize: 14,
    color: "#FFD700",
    fontWeight: "700",
  },
  actions: {
    alignItems: "flex-end",
  },
  chip: {
    marginTop: 8,
  },
  chipLearned: {
    backgroundColor: Colors.cream,
  },
  chipNotLearned: {
    backgroundColor: Colors.white,
    borderWidth: 2,
    borderColor: Colors.purple,
  },
  saveButton: {
    position: "absolute",
    bottom: 20,
    backgroundColor: Colors.black,
    marginHorizontal: 20,
    borderRadius: 8,
  },
  saveButtonLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: "600",
  },
});
