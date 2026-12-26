import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
const source = await readFile(new URL("../app/js/core.js", import.meta.url), "utf8");
const { verifyManifest } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

const payload = new Blob(["REPLIXOR evidence payload"]);
const digest = "4f2c8b8d4e4f8f5b4d4f2d6a8f9b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b";
const realHash = await crypto.subtle.digest("SHA-256", await payload.arrayBuffer());
const hash = [...new Uint8Array(realHash)].map(x=>x.toString(16).padStart(2,"0")).join("");
const valid = {schema_version:"1.0",artifacts:[{path:"logs/run.txt",size_bytes:payload.size,sha256:hash}]};

let r = await verifyManifest(valid,{"logs/run.txt":payload});
assert.equal(r.verdict,"ACCEPT");
assert.equal(r.reasons.length,0);

r = await verifyManifest(valid,{"logs/run.txt":new Blob(["tampered"])});
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.some(x=>x.startsWith("SIZE_MISMATCH")||x.startsWith("HASH_MISMATCH")));

r = await verifyManifest(valid,{});
assert.equal(r.verdict,"INCONCLUSIVE");
assert.ok(r.reasons.includes("MISSING_FILE:logs/run.txt"));

r = await verifyManifest({schema_version:"1.0",artifacts:[{path:"../secret",size_bytes:1,sha256:hash}]},{});
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.some(x=>x.startsWith("UNSAFE_PATH")));

r = await verifyManifest({schema_version:"1.0",artifacts:[{path:"x",size_bytes:0,sha256:hash},{path:"x",size_bytes:0,sha256:hash}]},{});
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.includes("DUPLICATE_PATH:x"));

r = await verifyManifest({schema_version:"1.0",artifacts:[{path:"x",size_bytes:-1,sha256:"bad"}]},{});
assert.equal(r.verdict,"INCONCLUSIVE");
assert.ok(r.reasons.some(x=>x.startsWith("MALFORMED_ARTIFACT_METADATA")));

r = await verifyManifest({schema_version:"1.0",artifacts:[]},{});
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.includes("ARTIFACT_LIST_EMPTY"));

r = await verifyManifest({schema_version:"0.9",artifacts:[{path:"logs/run.txt",size_bytes:payload.size,sha256:hash}]},{"logs/run.txt":payload});
assert.equal(r.verdict,"INCONCLUSIVE");
assert.ok(r.reasons.includes("UNSUPPORTED_SCHEMA"));


const binaryFile = new Blob(["binary fixture"]);
const inputFile = new Blob(["input fixture"]);
const hashOf = async file => [...new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer()))].map(x=>x.toString(16).padStart(2,"0")).join("");
const expected = {investigation_id:"case-1",binary_sha256:await hashOf(binaryFile),input_sha256:await hashOf(inputFile)};
const bound = {schema_version:"1.0",binding:expected,artifacts:[
  {path:"logs/run.txt",size_bytes:payload.size,sha256:hash},
  {path:"program.bin",size_bytes:binaryFile.size,sha256:expected.binary_sha256},
  {path:"crash.input",size_bytes:inputFile.size,sha256:expected.input_sha256}
]};
const boundFiles = {"logs/run.txt":payload,"program.bin":binaryFile,"crash.input":inputFile};
r = await verifyManifest(bound,boundFiles,expected);
assert.equal(r.verdict,"ACCEPT");
r = await verifyManifest(valid,{"logs/run.txt":payload},expected);
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.includes("CASE_BINDING_MISSING_OR_MISMATCH"));
r = await verifyManifest({...bound,artifacts:bound.artifacts.filter(a=>a.path!=="crash.input")},boundFiles,expected);
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.includes("REQUIRED_INPUT_ARTIFACT_MISSING"));
r = await verifyManifest({...bound,binding:{...expected,binary_sha256:"c".repeat(64)}},boundFiles,expected);
assert.equal(r.verdict,"REJECT");
assert.ok(r.reasons.includes("BINARY_BINDING_MISSING_OR_MISMATCH"));

console.log("Evidence manifest verification tests passed.");
