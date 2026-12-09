"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const root = path.resolve(__dirname, "..");
const constants = require(path.join(root, "src", "constants.js"));
const background = require(path.join(root, "background.js"));

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

test("manifest.json is valid MV3 with existing icons and content scripts", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.strictEqual(manifest.manifest_version, 3);
  assert.strictEqual(manifest.name, "Jarvis for Udemy");
  assert.ok(manifest.background && manifest.background.service_worker === "background.js");
  assert.ok(fs.existsSync(path.join(root, manifest.background.service_worker)));

  for (const iconPath of Object.values(manifest.icons)) {
    assert.ok(fs.existsSync(path.join(root, iconPath)), `Missing icon ${iconPath}`);
  }

  for (const scriptPath of manifest.content_scripts[0].js) {
    assert.ok(fs.existsSync(path.join(root, scriptPath)), `Missing content script ${scriptPath}`);
  }
});

test("all JavaScript files pass node --check", () => {
  const jsFiles = [
    "background.js",
    "popup.js",
    ...constants.CONTENT_FILES
  ];
  for (const rel of jsFiles) {
    execFileSync(process.execPath, ["--check", path.join(root, rel)]);
  }
});

test("UDEMY_LEARN_URL_RE matches global udemy.com and enterprise subdomains", () => {
  assert.ok(constants.UDEMY_LEARN_URL_RE.test("https://www.udemy.com/course/react/learn/lecture/123"));
  assert.ok(constants.UDEMY_LEARN_URL_RE.test("https://udemy.com/course/react/learn/lecture/123"));
  assert.ok(constants.UDEMY_LEARN_URL_RE.test("https://innovaccer.udemy.com/course/aws/learn/quiz/456"));
  assert.ok(constants.UDEMY_LEARN_URL_RE.test("https://acme-corp.udemy.com/course/k8s/learn/quiz/789/test"));
  assert.ok(!constants.UDEMY_LEARN_URL_RE.test("https://www.udemy.com/course/react/"));
  assert.ok(!constants.UDEMY_LEARN_URL_RE.test("https://www.google.com/"));
});

test("parseSectionRatio parses section completion accurately", () => {
  assert.deepStrictEqual(constants.parseSectionRatio("Section 20: Serverless 4 / 5 | 16min"), {
    done: 4,
    total: 5
  });
  assert.deepStrictEqual(constants.parseSectionRatio("18 / 18 | 1hr"), { done: 18, total: 18 });
  assert.strictEqual(constants.parseSectionRatio("No ratio here"), null);
});

test("parseExamProgressText handles exam slash format and Question X of Y", () => {
  assert.deepStrictEqual(constants.parseExamProgressText("22/40"), { current: 22, total: 40 });
  assert.deepStrictEqual(constants.parseExamProgressText("40 / 40"), { current: 40, total: 40 });
  assert.deepStrictEqual(constants.parseExamProgressText("Question 5 of 12"), {
    current: 5,
    total: 12
  });
  assert.strictEqual(constants.parseExamProgressText("0/10"), null);
  assert.strictEqual(constants.parseExamProgressText("41/40"), null);
  assert.strictEqual(constants.parseExamProgressText("4 / 5 | 16min"), null);
});

test("extractJsonCandidates extracts clean JSON from wrapped Gemini text", () => {
  const fenced = "```json\n{\"selectedIndices\": [2]}\n```";
  assert.deepStrictEqual(background.extractJsonCandidates(fenced)[0], { selectedIndices: [2] });

  const withProse = "Here is the reasoning {not json} and answer: {\"selectedIndices\": [1, 3]}";
  const cands = background.extractJsonCandidates(withProse);
  assert.ok(cands.some((c) => Array.isArray(c.selectedIndices) && c.selectedIndices[0] === 1));
});

console.log(`\nAll ${passed} tests passed!`);
