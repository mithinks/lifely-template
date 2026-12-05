// Save a secret (like your Notion key) into .env.local without it showing on
// screen or passing through a chat. Run it in your own terminal:
//
//   npm run save-secret NOTION_TOKEN
//
// Paste the value when asked (nothing appears while you paste) and press
// Enter. If the name is already in .env.local, its value is replaced.

import { readFile, writeFile } from "node:fs/promises";

const name = process.argv[2];
if (!name || !/^[A-Z][A-Z0-9_]*$/.test(name)) {
  console.error("\n  Say which one to save, for example: npm run save-secret NOTION_TOKEN\n");
  process.exit(1);
}
if (!process.stdin.isTTY) {
  console.error("\n  Run this in your own terminal window, so you can paste the value privately.\n");
  process.exit(1);
}

/** Read one line from the keyboard without echoing it. */
function readHidden(prompt) {
  return new Promise((resolve) => {
    process.stdout.write(prompt);
    const stdin = process.stdin;
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (chunk) => {
      for (const ch of chunk) {
        if (ch === "\r" || ch === "\n") {
          stdin.setRawMode(false);
          stdin.pause();
          stdin.off("data", onData);
          process.stdout.write("\n");
          return resolve(value);
        }
        if (ch === "\u0003") process.exit(1); // Ctrl+C
        if (ch === "\u007f" || ch === "\b") value = value.slice(0, -1);
        else value += ch;
      }
    };
    stdin.on("data", onData);
  });
}

const value = (await readHidden(`  Paste your ${name} and press Enter (it stays hidden): `)).trim();
if (!value) {
  console.error("\n  Nothing was pasted, so nothing was saved.\n");
  process.exit(1);
}

let text = "";
try {
  text = await readFile(".env.local", "utf8");
} catch {
  // No file yet: it's made below.
}
const lines = text.split(/\r?\n/).filter((line) => !line.startsWith(`${name}=`));
while (lines.length && lines.at(-1) === "") lines.pop();
lines.push(`${name}=${value}`);
await writeFile(".env.local", `${lines.join("\n")}\n`);
console.log(`\n  Saved ${name} in .env.local (${value.length} characters). It is never shown or committed.\n`);
