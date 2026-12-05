// Notion setup helper. Run from the project folder:
//
//   npm run notion:connect  use an existing database (NOTION_DATABASE link):
//                           adds any missing columns and saves its id
//   npm run notion:create   or make a new "Lifely" database inside a page
//                           (NOTION_PARENT_PAGE_ID link)
//   npm run notion:import   copy items from .data/items.json into it
//   npm run notion:check    check the connection and count the rows
//
// It reads NOTION_TOKEN, NOTION_DATABASE, NOTION_PARENT_PAGE_ID and
// NOTION_DATA_SOURCE_ID from .env.local. It never prints the token.

import { readFile, appendFile } from "node:fs/promises";
import { DATABASE_PROPERTIES, notion, queryAll, toNotionProperties, fromNotionPage } from "../src/lib/notion.ts";

const { NOTION_TOKEN, NOTION_DATABASE, NOTION_PARENT_PAGE_ID, NOTION_DATA_SOURCE_ID } = process.env;
const command = process.argv[2];

function fail(message) {
  console.error(`\n  ${message}\n`);
  process.exit(1);
}

if (!NOTION_TOKEN) fail("NOTION_TOKEN is missing from .env.local.");

/** Accept a full Notion link or a bare id; return the 32-character id. */
function pageIdFrom(value) {
  const match = (value ?? "").replace(/-/g, "").match(/([0-9a-f]{32})(?:\?|$)/i);
  return match?.[1];
}

async function connect() {
  // Safe to run again: with NOTION_DATA_SOURCE_ID already set, it only adds
  // columns that newer versions of Lifely need.
  if (NOTION_DATA_SOURCE_ID) return addColumns(NOTION_DATA_SOURCE_ID, false);
  const databaseId = pageIdFrom(NOTION_DATABASE);
  if (!databaseId) fail("NOTION_DATABASE is missing or not a Notion database link.");

  let db;
  try {
    db = await notion(NOTION_TOKEN, "GET", `/databases/${databaseId}`);
  } catch (error) {
    if (error.status === 404) {
      fail("Notion can't find that database for this connection. In Notion, open the database, click •••, then Connections, and add your connection.");
    }
    throw error;
  }
  const sourceId = db.data_sources?.[0]?.id;
  if (!sourceId) fail("That database has no data source Notion will share.");
  if (db.data_sources.length > 1) console.log("  Note: this database has more than one data source. Using the first.");
  await addColumns(sourceId, true);
}

async function addColumns(sourceId, isNew) {
  // Work out which columns to add, and rename the title column to "Title".
  const source = await notion(NOTION_TOKEN, "GET", `/data_sources/${sourceId}`);
  const existing = source.properties ?? {};
  const changes = {};
  const titleName = Object.values(existing).find((prop) => prop.type === "title")?.name;
  if (titleName && titleName !== "Title") changes[titleName] = { name: "Title" };

  const clashes = [];
  for (const [name, config] of Object.entries(DATABASE_PROPERTIES)) {
    if (name === "Title") continue;
    const wantType = Object.keys(config)[0];
    if (!existing[name]) changes[name] = config;
    else if (existing[name].type !== wantType) clashes.push(`"${name}" is a ${existing[name].type} column but needs to be ${wantType}`);
  }
  if (clashes.length) {
    fail(
      `Some columns already exist with a different type:\n  - ${clashes.join("\n  - ")}\n` +
        "  Rename or delete them in Notion, then run this again.",
    );
  }

  if (Object.keys(changes).length) await notion(NOTION_TOKEN, "PATCH", `/data_sources/${sourceId}`, { properties: changes });

  const added = Object.keys(changes).filter((k) => k !== titleName);
  if (!isNew) {
    console.log(added.length ? `\n  Added ${added.length} new column(s): ${added.join(", ")}.\n` : "\n  All columns are up to date.\n");
    return;
  }
  await appendFile(".env.local", `\n# Added by npm run notion:connect\nNOTION_DATA_SOURCE_ID=${sourceId}\n`);
  console.log("\n  Connected to your database.");
  if (titleName && titleName !== "Title") console.log(`  Renamed its "${titleName}" column to "Title".`);
  console.log(`  Added ${added.length} columns. Saved its id to .env.local.`);
  console.log("  Next: npm run notion:import (optional), then restart npm run dev.\n");
}

async function create() {
  if (NOTION_DATA_SOURCE_ID) fail("NOTION_DATA_SOURCE_ID is already set, so the database exists. Remove it first to make a new one.");
  const parent = pageIdFrom(NOTION_PARENT_PAGE_ID);
  if (!parent) fail("NOTION_PARENT_PAGE_ID is missing or not a Notion page link.");

  const db = await notion(NOTION_TOKEN, "POST", "/databases", {
    parent: { type: "page_id", page_id: parent },
    title: [{ type: "text", text: { content: "Lifely" } }],
    is_inline: true,
    initial_data_source: { properties: DATABASE_PROPERTIES },
  });
  let sources = db.data_sources;
  if (!sources?.length) sources = (await notion(NOTION_TOKEN, "GET", `/databases/${db.id}`)).data_sources;
  const sourceId = sources?.[0]?.id;
  if (!sourceId) fail(`Made database ${db.id} but Notion did not return its data source id.`);

  await appendFile(".env.local", `\n# Added by npm run notion:create\nNOTION_DATA_SOURCE_ID=${sourceId}\n`);
  console.log(`\n  Created the "Lifely" database in your Notion page.`);
  console.log(`  Saved its id to .env.local. Next: npm run notion:import (optional), then restart npm run dev.\n`);
}

async function importItems() {
  if (!NOTION_DATA_SOURCE_ID) fail("Run npm run notion:create first.");
  const existing = await queryAll(NOTION_TOKEN, NOTION_DATA_SOURCE_ID);
  if (existing.length) fail(`The Notion database already has ${existing.length} rows. Import only works into an empty one.`);

  let items;
  try {
    items = JSON.parse(await readFile(".data/items.json", "utf8"));
  } catch {
    fail("No .data/items.json to import. Open the dashboard once first, or skip importing.");
  }

  // Parents first, so subtasks can point at their parent's new Notion id.
  const newId = new Map();
  const ordered = [...items.filter((i) => !i.parentId), ...items.filter((i) => i.parentId)];
  for (const [n, item] of ordered.entries()) {
    const { id, createdAt, updatedAt, ...rest } = item;
    void createdAt; void updatedAt;
    if (rest.parentId) rest.parentId = newId.get(rest.parentId);
    const page = await notion(NOTION_TOKEN, "POST", "/pages", {
      parent: { type: "data_source_id", data_source_id: NOTION_DATA_SOURCE_ID },
      properties: toNotionProperties(rest),
    });
    newId.set(id, page.id);
    process.stdout.write(`\r  Copied ${n + 1} of ${ordered.length}`);
    await new Promise((r) => setTimeout(r, 350)); // stay under Notion's 3 requests a second
  }
  console.log(`\n  Done. Restart npm run dev to use Notion.\n`);
}

async function check() {
  if (!NOTION_DATA_SOURCE_ID) fail("NOTION_DATA_SOURCE_ID is missing. Run npm run notion:create first.");
  const pages = await queryAll(NOTION_TOKEN, NOTION_DATA_SOURCE_ID);
  const items = pages.map(fromNotionPage).filter(Boolean);
  console.log(`\n  Connected. ${pages.length} rows in Notion, ${items.length} readable as dashboard items.`);
  if (items.length < pages.length) console.log("  Rows without a Title or a valid Section are skipped.");
  console.log("");
}

const commands = { connect, create, import: importItems, check };
if (!commands[command]) fail("Use: connect, create, import or check.");
commands[command]().catch((error) => fail(error.message));
