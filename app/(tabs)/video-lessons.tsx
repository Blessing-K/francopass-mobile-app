import React, { useEffect, useState } from "react";
import { Alert, FlatList, Linking, StyleSheet, Text } from "react-native";
import { Button, Card, Paragraph } from "react-native-paper";
import { SafeAreaView } from "react-native-safe-area-context";
import { Colors, commonStyles } from "../../constants/styles";
import videosData from "../../data/videos.json";

type VideoItem = {
  videoId: string;
  title: string;
  instructor: string;
  url: string;
  duration: string;
  level?: string;
};

export default function VideoLessonsScreen() {
  const [videos, setVideos] = useState<VideoItem[]>([]);

  useEffect(() => {
    setVideos(videosData || []);
  }, []);

  const openVideo = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (supported) {
        await Linking.openURL(url);
      } else {
        Alert.alert(
          "Cannot open URL",
          "This URL cannot be opened on your device.",
        );
      }
    } catch (error) {
      console.error("Error opening URL", error);
      Alert.alert("Error", "Failed to open video URL.");
    }
  };

  const renderItem = ({ item }: { item: VideoItem }) => (
    <Card style={styles.card}>
      <Card.Title
        title={item.title}
        subtitle={`${item.instructor} • ${item.level || ""} • ${item.duration}`}
        titleStyle={styles.cardTitle}
        subtitleStyle={styles.cardSubtitle}
      />
      <Card.Content>
        <Paragraph style={styles.paragraph}>
          A short lesson by {item.instructor} for level {item.level || "All"}.
        </Paragraph>
      </Card.Content>
      <Card.Actions style={styles.cardActions}>
        <Button
          mode="contained"
          onPress={() => openVideo(item.url)}
          style={styles.playButton}
          labelStyle={styles.playButtonLabel}
        >
          Play
        </Button>
        <Button
          mode="outlined"
          onPress={() =>
            Alert.alert("Save", "Save lesson feature yet to be implemented")
          }
          style={{ borderColor: Colors.purple, borderWidth: 2 }}
          labelStyle={{ color: Colors.purple, fontWeight: "700" }}
        >
          Save
        </Button>
      </Card.Actions>
    </Card>
  );

  return (
    <SafeAreaView style={commonStyles.container}>
      <Text style={commonStyles.title}>Video Lessons</Text>
      <Text style={commonStyles.text}>
        Browse lessons uploaded by certified instructors.
      </Text>

      <FlatList
        data={videos}
        renderItem={renderItem}
        keyExtractor={(item) => item.videoId}
        contentContainerStyle={{
          paddingVertical: 16,
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  card: {
    width: "100%",
    marginVertical: 12,
    marginHorizontal: 16,
    backgroundColor: Colors.white,
    elevation: 2,
    borderRadius: 12,
    maxWidth: 900,
    alignSelf: "center",
  },
  cardTitle: {
    color: Colors.black,
    fontSize: 16,
    fontWeight: "700",
  },
  cardSubtitle: {
    color: "#FFD700",
    fontSize: 13,
    fontWeight: "700",
  },
  paragraph: {
    color: Colors.black,
    fontSize: 14,
    lineHeight: 20,
  },
  cardActions: {
    justifyContent: "space-between",
    padding: 12,
    gap: 8,
  },
  playButton: {
    backgroundColor: Colors.black,
    borderRadius: 8,
  },
  playButtonLabel: {
    color: Colors.white,
    fontWeight: "600",
  },
});
