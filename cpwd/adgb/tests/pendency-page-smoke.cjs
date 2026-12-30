'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'pendency', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = Array.from(html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/gi));

assert.ok(scripts.length > 0, 'RTI & PG page must contain its application script');
for (const [index, match] of scripts.entries()) {
  assert.ok(match[1].trim(), `inline script ${index + 1} must not be empty`);
  assert.doesNotThrow(() => new Function(match[1]), `inline script ${index + 1} must parse`);
}
assert.match(html, /function startPortal\(/, 'administrator portal startup must remain present');
assert.match(html, /function tableDashboard\(/, 'dashboard renderer must remain present');

const referenceSource = scripts[0][1].match(/function pdfReferences\(s\)\{[\s\S]*?\n\}/);
assert.ok(referenceSource, 'PDF registration-number matcher must be present');
const pdfReferences = new Function('return (' + referenceSource[0] + ')')();
assert.deepEqual(pdfReferences('CPWD / R / 2026 / 001234'), ['CPWD/R/2026/001234']);
assert.deepEqual(pdfReferences('RTI / 2026 / 001234'), ['RTI/2026/001234']);
assert.deepEqual(pdfReferences('Received on 30 / 12 / 2026'), []);

assert.match(html, /Show extracted text|Show extracted text|Show extracted PDF text/i, 'unrecognised PDF pages must expose local extracted text');
assert.match(html, /pdfImportNeedsConfirmation/, 'PDF batches with no extracted case rows must be tracked');
assert.match(html, /At least one selected PDF did not produce individual case rows/, 'publishing must warn before accepting an unverified zero-case PDF batch');
console.log('RTI & PG pendency page: JavaScript syntax, spaced registration IDs and extraction fallback checks passed.');
