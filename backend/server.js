/* global __dirname */
const dotenv = require("dotenv");
const path = require("path");
// Try loading backend/.env first, then fall back to project root ../.env
const backendEnv = path.resolve(__dirname, ".env");
dotenv.config({ path: backendEnv });
if (!process.env.MONGO_URI) {
  const projectEnv = path.resolve(__dirname, "../.env");
  dotenv.config({ path: projectEnv });
}

const express = require("express");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cors = require("cors");
const mongoose = require("mongoose");

const MONGO_URI = process.env.MONGO_URI;
const DB_NAME = process.env.DB_NAME || "francopass";
const JWT_SECRET = process.env.JWT_SECRET || "dev-secret";
// Default to 3000 (common dev port). Can be overridden with PORT env var.
const PORT = process.env.PORT || 3000;

if (!MONGO_URI) {
  console.warn(
    "MONGO_URI not set in environment. Check backend/.env or project root .env",
  );
} else {
  // Connect to mongodb
  mongoose
    .connect(MONGO_URI, { dbName: DB_NAME })
    .then(() => console.log("Connected to MongoDB"))
    .catch((err) => console.error("MongoDB connection error:", err));
}

// User schema
const userSchema = new mongoose.Schema(
  {
    username: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    passwordHash: { type: String, required: true },
    level: { type: String, default: "DELF A1" },
    testsTaken: { type: Number, default: 0 },
    avgScore: { type: Number, default: 0 },
    vocabWordsLearned: { type: Number, default: 0 },
    badges: { type: [String], default: [] },
    progress: { type: Number, default: 0 },
    subscription: { type: String, default: "free" },
    name: { type: String },
  },
  { timestamps: true },
);

const User = mongoose.model("User", userSchema);

const app = express();
app.use(cors());
app.use(express.json());

// Simple request logger to help diagnose incoming network requests from the app
app.use((req, res, next) => {
  try {
    console.log(
      "[backend]",
      req.method,
      req.path,
      "from",
      req.headers.origin || req.ip,
    );
  } catch (_e) {
    // ignore logging errors
  }
  next();
});

// Health check endpoint (for Render uptime & demo warm-up)
app.get("/health", (req, res) => {
  res.status(200).json({
    ok: true,
    service: "francopass-mobile-backend",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

function createToken(user) {
  return jwt.sign(
    { id: user._id.toString(), username: user.username },
    JWT_SECRET,
    { expiresIn: "30d" },
  );
}

// Signup
app.post("/auth/signup", async (req, res) => {
  try {
    const { username, email, password, level } = req.body || {};
    if (!username || !email || !password)
      return res.status(400).send("Missing fields");

    const exists = await User.findOne({
      $or: [{ username }, { email }],
    }).lean();
    if (exists) return res.status(409).send("User already exists");

    const hash = await bcrypt.hash(password, 10);
    const user = new User({
      username,
      email,
      passwordHash: hash,
      level,
      name: username,
    });
    await user.save();

    const token = createToken(user);
    return res.json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        name: user.name,
        level: user.level,
        testsTaken: user.testsTaken || 0,
        avgScore: Math.round((user.avgScore || 0) * 10) / 10,
        vocabWordsLearned: user.vocabWordsLearned || 0,
        badges: user.badges || [],
        progress: user.progress || 0,
        subscription: user.subscription || "free",
      },
      token,
    });
  } catch (err) {
    console.error("Signup error", err);
    return res.status(500).send("Server error");
  }
});

// Login
app.post("/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body || {};
    if (!username || !password) return res.status(400).send("Missing fields");

    const user = await User.findOne({
      $or: [{ username }, { email: username }],
    });
    if (!user) return res.status(401).send("Invalid credentials");
    // Support both current `passwordHash` field and legacy `password` field
    const storedHash = user.passwordHash || user.password || "";
    const ok = await bcrypt.compare(password, storedHash);
    if (!ok) return res.status(401).send("Invalid credentials");

    const token = createToken(user);
    return res.json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        name: user.name,
        level: user.level,
        testsTaken: user.testsTaken || 0,
        avgScore: Math.round((user.avgScore || 0) * 10) / 10,
        vocabWordsLearned: user.vocabWordsLearned || 0,
        badges: user.badges || [],
        progress: user.progress || 0,
        subscription: user.subscription || "free",
      },
      token,
    });
  } catch (err) {
    console.error("Login error", err);
    return res.status(500).send("Server error");
  }
});

// Auth middleware
async function requireAuth(req, res, next) {
  try {
    const auth = req.headers.authorization;
    if (!auth) return res.status(401).send("Missing Authorization");
    const parts = auth.split(" ");
    if (parts.length !== 2)
      return res.status(401).send("Invalid Authorization");
    const token = parts[1];
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = payload;
    next();
  } catch (_err) {
    return res.status(401).send("Invalid token");
  }
}

// Profile
app.get("/user/profile", requireAuth, async (req, res) => {
  try {
    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).send("User not found");

    // Recalculate badges based on current stats
    const badges = new Set(u.badges || []);
    const currentTests = u.testsTaken || 0;
    const currentAvg = u.avgScore || 0;
    const currentVocab = u.vocabWordsLearned || 0;
    const currentLevel = u.level || "A1";

    // Test badges
    if (currentTests >= 1 && !badges.has("🎓 First Test"))
      badges.add("🎓 First Test");
    if (
      currentTests >= 1 &&
      currentAvg >= 100 &&
      !badges.has("🏆 Perfect Score")
    )
      badges.add("🏆 Perfect Score");
    if (
      currentTests >= 3 &&
      currentAvg >= 85 &&
      !badges.has("🌟 High Achiever")
    )
      badges.add("🌟 High Achiever");
    if (currentTests >= 3 && !badges.has("💪 Test Warrior"))
      badges.add("💪 Test Warrior");
    if (currentTests >= 5 && !badges.has("🎯 Test Master"))
      badges.add("🎯 Test Master");
    if (currentTests >= 8 && !badges.has("👑 Test Champion"))
      badges.add("👑 Test Champion");

    // Vocab badges
    if (currentVocab >= 1 && !badges.has("📚 First Words"))
      badges.add("📚 First Words");
    if (currentVocab >= 5 && !badges.has("📖 Vocab Learner"))
      badges.add("📖 Vocab Learner");
    if (currentVocab >= 10 && !badges.has("📕 Vocab Builder"))
      badges.add("📕 Vocab Builder");
    if (currentVocab >= 20 && !badges.has("📗 Vocab Master"))
      badges.add("📗 Vocab Master");

    // Level badges
    if (currentLevel === "A2" && !badges.has("🥉 A2 Achieved"))
      badges.add("🥉 A2 Achieved");
    if (currentLevel === "B1" && !badges.has("🥈 B1 Achieved"))
      badges.add("🥈 B1 Achieved");
    if (currentLevel === "B2" && !badges.has("🥇 B2 Master"))
      badges.add("🥇 B2 Master");

    // Update badges if changed
    const badgesArray = Array.from(badges);
    if (badgesArray.length !== (u.badges || []).length) {
      u.badges = badgesArray;
      await u.save();
    }

    const out = {
      id: u._id,
      username: u.username,
      email: u.email,
      name: u.name,
      level: u.level,
      testsTaken: u.testsTaken || 0,
      avgScore: Math.round((u.avgScore || 0) * 10) / 10,
      vocabWordsLearned: u.vocabWordsLearned || 0,
      badges: badgesArray,
      progress: u.progress || 0,
      subscription: u.subscription || "free",
    };
    res.json(out);
  } catch (err) {
    console.error("Profile error", err);
    res.status(500).send("Server error");
  }
});

// Update progress
app.post("/user/progress", requireAuth, async (req, res) => {
  try {
    const { progress, testsTakenIncrement, vocabLearnedIncrement } =
      req.body || {};

    if (typeof progress !== "number")
      return res.status(400).send("Invalid progress");

    const u = await User.findById(req.user.id);
    if (!u) return res.status(404).send("User not found");

    u.progress = progress;

    // If testsTakenIncrement is provided, update running average of scores
    if (typeof testsTakenIncrement === "number" && testsTakenIncrement > 0) {
      const prevCount = u.testsTaken || 0;
      const prevAvg = u.avgScore || 0;
      const newCount = prevCount + testsTakenIncrement;
      // Store avgScore as percentage (0-100 scale)
      const newAvg =
        (prevAvg * prevCount + progress * 100 * testsTakenIncrement) /
        Math.max(1, newCount);
      u.testsTaken = newCount;
      u.avgScore = newAvg;
    }

    if (
      typeof vocabLearnedIncrement === "number" &&
      vocabLearnedIncrement > 0
    ) {
      u.vocabWordsLearned = (u.vocabWordsLearned || 0) + vocabLearnedIncrement;
    }

    // Level progression logic: A1 -> A2 -> B1 -> B2 only
    // User reaches B2 after completing most tests with high scores and vocab
    const levelProgression = [
      { level: "A1", minTests: 0, minScore: 0 },
      { level: "A2", minTests: 2, minScore: 60 },
      { level: "B1", minTests: 4, minScore: 70 },
      { level: "B2", minTests: 6, minScore: 80 }, // Reaches B2 with consistent high performance
    ];

    const currentTests = u.testsTaken || 0;
    const currentAvg = u.avgScore || 0;
    const currentVocab = u.vocabWordsLearned || 0;

    // Find highest level user qualifies for
    let levelChanged = false;
    for (let i = levelProgression.length - 1; i >= 0; i--) {
      const { level, minTests, minScore } = levelProgression[i];
      if (currentTests >= minTests && currentAvg >= minScore) {
        // Only update if it's a higher level (don't downgrade)
        const currentLevelIndex = levelProgression.findIndex(
          (l) => u.level && u.level.includes(l.level),
        );
        if (currentLevelIndex === -1 || i > currentLevelIndex) {
          const oldLevel = u.level;
          u.level = level;
          levelChanged = oldLevel !== level;
        }
        break;
      }
    }

    // Badge earning logic
    const badges = new Set(u.badges || []);

    // First test badge
    if (currentTests >= 1 && !badges.has("🎓 First Test")) {
      badges.add("🎓 First Test");
    }

    // Perfect score badge
    if (
      testsTakenIncrement &&
      progress >= 1 &&
      !badges.has("🏆 Perfect Score")
    ) {
      badges.add("🏆 Perfect Score");
    }

    // High achiever badge (85%+ average with 3+ tests)
    if (
      currentAvg >= 85 &&
      currentTests >= 3 &&
      !badges.has("🌟 High Achiever")
    ) {
      badges.add("🌟 High Achiever");
    }

    // Test mastery badges (adjusted for A1-B2 progression)
    if (currentTests >= 3 && !badges.has("💪 Test Warrior")) {
      badges.add("💪 Test Warrior");
    }
    if (currentTests >= 5 && !badges.has("🔥 Test Master")) {
      badges.add("🔥 Test Master");
    }
    if (currentTests >= 8 && !badges.has("👑 Test Champion")) {
      badges.add("👑 Test Champion");
    }

    // Vocabulary badges - mark multiple words to earn
    if (currentVocab >= 1 && !badges.has("📚 First Words")) {
      badges.add("📚 First Words");
    }
    if (currentVocab >= 5 && !badges.has("📖 Vocab Learner")) {
      badges.add("📖 Vocab Learner");
    }
    if (currentVocab >= 10 && !badges.has("📝 Vocab Builder")) {
      badges.add("📝 Vocab Builder");
    }
    if (currentVocab >= 20 && !badges.has("🎓 Vocab Master")) {
      badges.add("🎓 Vocab Master");
    }

    // Level achievement badges (A1 -> A2 -> B1 -> B2 only)
    if (levelChanged) {
      if (u.level === "A2" && !badges.has("🏅 A2 Achieved")) {
        badges.add("🏅 A2 Achieved");
      }
      if (u.level === "B1" && !badges.has("🏅 B1 Achieved")) {
        badges.add("🏅 B1 Achieved");
      }
      if (u.level === "B2" && !badges.has("🎯 B2 Master")) {
        badges.add("🎯 B2 Master");
      }
    }

    u.badges = Array.from(badges);

    await u.save();
    // Return updated user object so frontend can sync immediately
    const out = {
      id: u._id,
      username: u.username,
      email: u.email,
      name: u.name,
      level: u.level,
      testsTaken: u.testsTaken || 0,
      avgScore: Math.round((u.avgScore || 0) * 10) / 10,
      vocabWordsLearned: u.vocabWordsLearned || 0,
      badges: u.badges || [],
      progress: u.progress || 0,
      subscription: u.subscription || "free",
    };
    res.json({ ok: true, user: out });
  } catch (err) {
    console.error("Progress update error", err);
    res.status(500).send("Server error");
  }
});

app.get("/tests", (req, res) => {
  res.json({ tests: [] });
});

const server = app.listen(PORT, () => {
  console.log(`FrancoPass backend running on port ${PORT}`);
});

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE") {
    console.error(
      `Port ${PORT} already in use. Either set a different PORT or stop the process using it.`,
    );
  } else {
    console.error("Server error:", err);
  }
  process.exit(1);
});
