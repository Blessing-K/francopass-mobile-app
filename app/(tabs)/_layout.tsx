import { Tabs } from "expo-router";
import React from "react";

import { HapticTab } from "../../components/haptic-tab";
import { IconSymbol } from "../../components/ui/icon-symbol";
import { Colors } from "../../constants/theme";
import { useColorScheme } from "../../hooks/use-color-scheme";

import { Provider as PaperProvider } from "react-native-paper";

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <PaperProvider>
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors[colorScheme ?? "light"].tint,
          headerShown: false,
          tabBarButton: HapticTab,
        }}
      >
        <Tabs.Screen
          name="dashboard"
          options={{
            title: "Home",
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="house.fill" color={color} />
            ),
          }}
        />

        <Tabs.Screen
          name="practice"
          options={{
            title: "Practice",
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="book.closed.fill" color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="ai-feedback"
          options={{
            title: "AI Feedback",
            tabBarIcon: ({ color }) => (
              <IconSymbol
                size={28}
                name="waveform.badge.magnifyingglass"
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="vocabulary"
          options={{
            title: "Vocabulary",
            tabBarIcon: ({ color }) => (
              <IconSymbol
                size={28}
                name="text.book.closed.fill"
                color={color}
              />
            ),
          }}
        />
        <Tabs.Screen
          name="video-lessons"
          options={{
            title: "Video Lessons",
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="play.rectangle.fill" color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="profile"
          options={{
            title: "Profile",
            tabBarIcon: ({ color }) => (
              <IconSymbol size={28} name="person.fill" color={color} />
            ),
          }}
        />
      </Tabs>
    </PaperProvider>
  );
}
