// Prints the two random keys Lifely needs in Vercel, each with its name,
// so it's clear which value goes where. Run it in your own terminal:
//   npm run make-secret
// Copy each value straight into Vercel. Nothing is saved anywhere.
import { randomBytes } from "node:crypto";

const key = () => randomBytes(32).toString("hex");

console.log("");
console.log("Copy each value into Vercel (Environment Variables), next to its name:");
console.log("");
console.log("  AUTH_SECRET     " + key());
console.log("  INSTINCT_TOKEN  " + key());
console.log("");
console.log("Running this again makes new values. That's fine before you deploy.");
