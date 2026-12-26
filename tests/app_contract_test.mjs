import fs from "node:fs";
import assert from "node:assert/strict";

const html = fs.readFileSync("app/index.html", "utf8");
const main = fs.readFileSync("app/js/main.js", "utf8");
const db = fs.readFileSync("app/js/db.js", "utf8");
const core = fs.readFileSync("app/js/core.js", "utf8");

const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
assert.equal(ids.length, new Set(ids).size, "HTML element IDs must be unique");

const required = [
  "createProject", "memberForm", "memberName", "memberRole", "teamRoster", "envProfile", "investigationForm", "projectSelect", "caseTitle",
  "binary", "input", "os", "arch", "interface", "config", "expectedSignal", "crashLocation",
  "caseSelect", "binaryFacts", "parseBinary", "exportReport",
  "environmentNote", "exportJob", "resultFile", "runAgents",
  "agentBoard", "refreshViz", "vizSummary", "vizTimeline",
  "vizGraph", "verifyBundle", "bundleFiles", "evidenceView"
];
for (const id of required) assert(ids.includes(id), `Missing required UI element: #${id}`);

const referenced = [...main.matchAll(/\$\("#([A-Za-z][A-Za-z0-9_-]*)"\)/g)].map(m => m[1]);
for (const id of new Set(referenced)) assert(ids.includes(id), `Application references missing UI element: #${id}`);

assert.match(html, /type="module" src="\.\/js\/main\.js"/, "Workspace must load its ES module entrypoint");
assert.match(html, /id="agents"/, "Agent workflow section must exist");
assert.match(html, /id="visualizer"/, "Evidence visualizer section must exist");
assert.match(main, /team_members/, "Team roster must be persisted locally");
assert.match(main, /demo_pin/, "Prototype member PIN must be generated");
assert.ok(db.includes("DB_VERSION=3"), "Database version must migrate existing malformed team member stores");
assert.match(db, /tx\.objectStore\("team_members"\)\.keyPath!==\"member_id\"/, "Upgrade must repair the earlier incorrect team member key path");
assert.match(main, /workflowId=id\(\)/, "Each agent workflow execution must have a stable workflow ID");
assert.match(main, /assigned_to:assigned\("tester"\)/, "Tester agents must be assigned to a roster tester when available");
assert.match(main, /store:"claims"/, "Analyzer workflow must persist evidence-linked claims");
assert.match(main, /store:"verifications"/, "Evidence verifier must persist a verdict record");
assert.match(main, /NOT_TESTABLE/, "Workflow must distinguish claims that cannot be tested");
assert.match(main, /evidence_ids/, "Agent observations and claims must retain evidence references");
assert.match(main, /DETERMINISTIC_PROTOTYPE_RULES/, "Agent outputs must be labelled as deterministic prototype rules");
assert.match(main, /schema_version:"replixor\.investigation-report\.v1"/, "Investigation JSON export schema must be versioned");
assert.match(main, /await renderAgentHistory\(\);await renderVisualizer\(\)/, "Selecting a case must restore agent history and visualizer");
assert.match(db, /new Set\(records\.map\(x=>x\.store\)\)/, "IndexedDB write transaction must use unique store names");

console.log(`Browser workspace contract passed: ${ids.length} unique IDs, ${new Set(referenced).size} referenced controls, required workflows present.`);

assert.match(main, /jobs\.find\(x=>x\.job_id===r\?\.job_id\)/, "Worker result must bind to its exact exported job ID");
assert.match(main, /verdict:"NOT_TESTABLE"/, "Record linkage must never produce a VERIFIED crash verdict");
assert.match(main, /RECORD_LINKED/, "Record linkage must remain distinct from claim verification");
assert.match(main, /replixor\.report\.v1/, "rxcheck reports must be importable as external evidence");
assert.match(main, /HASH_BOUND_UNAUTHENTICATED/, "Imported rxcheck JSON must not be treated as authenticated execution");
assert.match(core, /BINARY_BINDING_MISSING_OR_MISMATCH/, "Evidence bundles must bind to the selected binary");
assert.match(core, /WORKER_SIGNATURE_VERIFICATION_NOT_CONFIGURED/, "Unsigned worker results must not be trusted");

assert.match(html, /id="expectedSignal"[^>]*required/, "Expected crash signal must be captured at intake");
assert.match(html, /id="crashLocation"/, "Optional crash location must be captured at intake");
assert.match(main, /claim:c\.claim/, "Expected signal and location must travel with exported jobs");
assert.match(main, /Reported: '\+esc\(run\.reported_verdict\)\+' \(not authenticated\)/, "Imported report verdict must be explicitly labelled unauthenticated");
assert.match(main, /unsupportedInput=.*detected_format==="UNKNOWN"/, "Unknown/text inputs must be NOT_TESTABLE");
