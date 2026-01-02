import AsyncStorage from "@react-native-async-storage/async-storage";
import React, { createContext, useContext, useEffect, useState } from "react";
import { Alert, Platform } from "react-native";
import { API_ENDPOINTS, probeApiBase } from "../config/api";

type User = {
  id?: string;
  username?: string;
  email?: string;
  level?: string;
} | null;

type AuthContextType = {
  user: User;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<void>;
  signup: (
    username: string,
    email: string,
    password: string,
    level: string
  ) => Promise<void>;
  logout: () => void;
  refreshProfile: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      // Debug: show resolved API base so we can confirm which host the app will call
      try {
        // allow probe to refine the API base (this will update API_ENDPOINTS via getters)
        await probeApiBase();
        console.log("API base (resolved):", API_ENDPOINTS.BASE);
      } catch (e) {
        console.warn("Could not determine API base", e);
      }
      // Helper: if running on Android emulator, localhost should map to 10.0.2.2
      const adjustForAndroid = (url: string) => {
        if (Platform.OS === "android" && url.includes("localhost")) {
          return url.replace("localhost", "10.0.2.2");
        }
        return url;
      };
      try {
        const savedToken = await AsyncStorage.getItem("franco_token");
        if (savedToken) {
          // verify token by fetching profile
          try {
            const profileUrl = adjustForAndroid(API_ENDPOINTS.PROFILE);
            const res = await fetch(profileUrl, {
              headers: { Authorization: `Bearer ${savedToken}` },
            });
            if (res.ok) {
              const data = await res.json();
              setUser(data);
              setToken(savedToken);
              await AsyncStorage.setItem("franco_user", JSON.stringify(data));
            } else {
              // invalid token: clear
              await AsyncStorage.removeItem("franco_token");
              await AsyncStorage.removeItem("franco_user");
              setUser(null);
              setToken(null);
            }
          } catch (e) {
            console.warn(
              "Token verification failed. API_BASE:",
              API_ENDPOINTS.BASE,
              e
            );
            // leave user null when verification can't be completed
            setUser(null);
            setToken(null);
          }
        }
      } catch (e) {
        console.warn("Auth load error", e);
      }
      setLoading(false);
    };
    load();
  }, []);

  const login = async (username: string, password: string) => {
    try {
      // Debug: log the endpoint being requested to help with network issues
      console.log("Auth: POST", API_ENDPOINTS.LOGIN);
      const loginUrl =
        Platform.OS === "android" && API_ENDPOINTS.LOGIN.includes("localhost")
          ? API_ENDPOINTS.LOGIN.replace("localhost", "10.0.2.2")
          : API_ENDPOINTS.LOGIN;
      const res = await fetch(loginUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      }).catch((fetchErr) => {
        console.error(
          "Network fetch error. API_BASE:",
          API_ENDPOINTS.BASE,
          fetchErr
        );
        throw fetchErr;
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Login failed");
      }
      const data = await res.json();
      setUser(data.user || { username });
      setToken(data.token || null);
      console.log(
        "Auth: login successful — user set:",
        data.user || { username }
      );
      await AsyncStorage.setItem(
        "franco_user",
        JSON.stringify(data.user || { username })
      );
      if (data.token) await AsyncStorage.setItem("franco_token", data.token);
    } catch (err: any) {
      console.warn("Login error", err);
      const msg = err?.message || String(err);
      if (msg.includes("Network request failed") || err instanceof TypeError) {
        const resolved = API_ENDPOINTS.BASE;
        const suggestion =
          Platform.OS === "android"
            ? `If you're using an Android emulator, try setting EXPO_PUBLIC_API_BASE to http://10.0.2.2:3000 or use the AVD host. If using a physical device, set EXPO_PUBLIC_API_BASE to your machine LAN IP (e.g. http://192.168.x.y:3000) and restart Expo.`
            : `If you're using iOS Simulator, localhost should work. For a physical device, set EXPO_PUBLIC_API_BASE to your machine LAN IP (e.g. http://192.168.x.y:3000) and restart Expo.`;
        Alert.alert(
          "Network Error",
          `Could not reach backend at ${resolved}. ${suggestion}`
        );
      } else {
        Alert.alert("Login Failed", err.message || "Unable to login");
      }
      throw err;
    }
  };

  const refreshProfile = async () => {
    if (!token) return;
    try {
      const profileUrl =
        Platform.OS === "android" && API_ENDPOINTS.PROFILE.includes("localhost")
          ? API_ENDPOINTS.PROFILE.replace("localhost", "10.0.2.2")
          : API_ENDPOINTS.PROFILE;
      const res = await fetch(profileUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setUser(data);
      await AsyncStorage.setItem("franco_user", JSON.stringify(data));
    } catch (e) {
      console.warn("refreshProfile error. API_BASE:", API_ENDPOINTS.BASE, e);
    }
  };

  const signup = async (
    username: string,
    email: string,
    password: string,
    level: string
  ) => {
    try {
      const signupUrl =
        Platform.OS === "android" && API_ENDPOINTS.SIGNUP.includes("localhost")
          ? API_ENDPOINTS.SIGNUP.replace("localhost", "10.0.2.2")
          : API_ENDPOINTS.SIGNUP;
      const res = await fetch(signupUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, email, password, level }),
      }).catch((fetchErr) => {
        console.error(
          "Network fetch error during signup. API_BASE:",
          API_ENDPOINTS.BASE,
          fetchErr
        );
        throw fetchErr;
      });
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || "Signup failed");
      }
      const data = await res.json();
      // Do not auto-login on signup. The app will navigate the user to login
      // after successful account creation. Keep signup response for caller.
      return data;
    } catch (err: any) {
      console.warn("Signup error", err);
      Alert.alert("Signup Failed", err.message || "Unable to sign up");
      throw err;
    }
  };

  const logout = async () => {
    setUser(null);
    setToken(null);
    await AsyncStorage.removeItem("franco_user");
    await AsyncStorage.removeItem("franco_token");
  };

  return (
    <AuthContext.Provider
      value={{ user, token, loading, login, signup, logout, refreshProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export default AuthContext;
