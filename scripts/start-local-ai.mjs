import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const python = resolve("tmp/mistral-pilot/.venv", process.platform === "win32" ? "Scripts/python.exe" : "bin/python");
if (!existsSync(python)) throw new Error("Missing pilot runtime. See README.md: Local AI.");
const args = process.argv.includes("--test")
  ? ["-m", "unittest", "discover", "-s", "tests", "-p", "test_local_ai.py"]
  : ["-u", "scripts/local_ai_server.py"];
const child = spawn(python, args, { stdio: "inherit", env: process.env });
child.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
child.on("exit", (code) => { process.exitCode = code ?? 1; });
