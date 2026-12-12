const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");
const dotenv = require("dotenv");

const frontendDir = path.resolve(__dirname, "..");
const rootDir = path.resolve(frontendDir, "..");
const envPath = path.join(rootDir, ".env");
const examplePath = path.join(rootDir, ".env.example");

if (fs.existsSync(envPath)) {
  dotenv.config({ path: envPath });
} else if (fs.existsSync(examplePath)) {
  dotenv.config({ path: examplePath });
}

execFileSync(process.execPath, ["--check", path.join(frontendDir, "app.js")], {
  stdio: "inherit",
});

console.log("Frontend JS syntax check: OK");
console.log("Frontend 12-Factor Env Summary:", {
  APP_NAME: process.env.APP_NAME || "RoomSync",
  APP_ENV: process.env.APP_ENV || "development",
  CAMPUS_NAME: process.env.CAMPUS_NAME || "Universitas Telkom Purwokerto",
  SERVER_HOST: process.env.SERVER_HOST || "127.0.0.1",
  SERVER_PORT: process.env.SERVER_PORT || "8080",
});
