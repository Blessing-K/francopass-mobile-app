import { StyleSheet } from "react-native";

export const Colors = {
  black: "#000000",
  white: "#FFFFFF",
  cream: "#F5F5DC",
  yellow: "#FFD500",
  purple: "#8B5CF6", // Vibrant purple
};

export const commonStyles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: Colors.black,
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    marginBottom: 20,
    color: Colors.white,
  },
  text: {
    color: Colors.white,
    marginBottom: 10,
    textAlign: "center",
  },
  // Common card container to keep consistent gutters and max width across screens
  card: {
    width: "100%",
    maxWidth: 900,
    alignSelf: "center",
    marginHorizontal: 12,
  },
  // Secondary/accent text (used for labels or subtle highlights)
  secondaryText: {
    color: Colors.yellow,
  },
});
