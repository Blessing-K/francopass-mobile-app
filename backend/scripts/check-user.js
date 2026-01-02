#!/usr/bin/env node

const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

const argv = process.argv.slice(2);
if (argv.length < 2) {
  console.error(
    "Usage: node scripts/check-user.js <username-or-email> <password>"
  );
  process.exit(2);
}
const [ident, password] = argv;

const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const DB_NAME = process.env.DB_NAME || "francopass";

if (!MONGO_URI) {
  console.error(
    "MONGO_URI is not set. Export MONGO_URI before running this script."
  );
  console.error(
    'Example: MONGO_URI="mongodb://localhost:27017" node scripts/check-user.js testuser pass123'
  );
  process.exit(2);
}

const UserSchema = new mongoose.Schema({}, { strict: false });
const User = mongoose.model("User_check", UserSchema, "users");

(async () => {
  try {
    await mongoose.connect(MONGO_URI, { dbName: DB_NAME });
    console.log("Connected to MongoDB (dbName=", DB_NAME, ")");

    const u = await User.findOne({
      $or: [{ username: ident }, { email: ident }],
    }).lean();
    if (!u) {
      console.log("User not found for", ident);
      process.exit(0);
    }

    console.log("User document keys:", Object.keys(u).join(", "));

    const storedHash = u.passwordHash || u.password || u.passwordHash || null;
    if (!storedHash) {
      console.log(
        "No password hash found on user document. Fields present:",
        Object.keys(u)
      );
      process.exit(0);
    }

    console.log("Stored hash preview:", storedHash.slice(0, 40));
    const ok = await bcrypt.compare(password, storedHash);
    console.log("bcrypt.compare result:", ok);

    if (!ok) {
      console.log(
        "Password did not match. Try the correct password or re-create the user via /auth/signup."
      );
    } else {
      console.log(
        "Password matches. Login should succeed against the backend."
      );
    }
  } catch (err) {
    console.error("Error while checking user:", err);
    process.exit(1);
  } finally {
    try {
      await mongoose.disconnect();
    } catch (_) {}
  }
})();
