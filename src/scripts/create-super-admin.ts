import fs from "node:fs";
import path from "node:path";
import readline from "node:readline";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { PlatformAdmin } from "../models/PlatformAdmin";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim();
    if (!process.env[key]) process.env[key] = val;
  }
}

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function promptHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    process.stdout.write(question);
    const stdin = process.stdin;
    let value = "";

    const onData = (chunk: Buffer) => {
      const str = chunk.toString("utf8");
      for (const ch of str) {
        if (ch === "\r" || ch === "\n" || ch === "\u0004") {
          stdin.setRawMode?.(false);
          stdin.pause();
          stdin.removeListener("data", onData);
          process.stdout.write("\n");
          resolve(value);
          return;
        }
        if (ch === "\u0003") {
          stdin.setRawMode?.(false);
          process.exit(130);
        }
        if (ch === "\u007f" || ch === "\b") {
          if (value.length > 0) value = value.slice(0, -1);
        } else {
          value += ch;
        }
      }
    };

    if (stdin.isTTY) {
      stdin.setRawMode(true);
    }
    stdin.resume();
    stdin.on("data", onData);
  });
}

async function main() {
  if (process.argv.length > 2) {
    console.error("Do not pass arguments. Run: npm run create-super-admin");
    process.exit(1);
  }

  loadEnvLocal();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set.");
    process.exit(1);
  }

  const name = await prompt("Name: ");
  const email = (await prompt("Email: ")).toLowerCase();
  const password = await promptHidden("Password (min 8 chars): ");

  if (name.length < 2) {
    console.error("Name must be at least 2 characters.");
    process.exit(1);
  }
  if (!email.includes("@")) {
    console.error("Invalid email.");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("Password must be at least 8 characters.");
    process.exit(1);
  }

  await mongoose.connect(uri);
  const passwordHash = await bcrypt.hash(password, 10);

  const existing = await PlatformAdmin.findOne({ email }).select("_id").lean();
  if (existing) {
    await PlatformAdmin.updateOne(
      { _id: existing._id },
      {
        $set: { name, passwordHash },
        $inc: { sessionVersion: 1 },
      }
    );
    console.log(`Super admin updated for ${email}. Old sessions signed out.`);
  } else {
    await PlatformAdmin.create({
      name,
      email,
      passwordHash,
      sessionVersion: 0,
    });
    console.log(`Super admin created for ${email}.`);
  }

  await mongoose.disconnect();
}

main().catch((err) => {
  console.error("Failed:", err instanceof Error ? err.message : "unknown error");
  process.exit(1);
});
