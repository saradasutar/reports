'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'pendency', 'index.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = Array.from(html.matchAll(/<script(?:\\s[^>]*)?>([\\s\\S]*?)<\\/script\\s*>/gi));

assert.ok(scripts.length > 0, 'RTI & PG page must contain its application script');
for (const [index, match] of scripts.entries()) {
  assert.ok(match[1].trim(), `inline script ${index + 1} must not be empty`);
  assert.doesNotThrow(() => new Function(match[1]), `inline script ${index + 1} must parse`);
}
assert.match(html, /function startPortal\\(/, 'administrator portal startup must remain present');
assert.match(html, /function tableDashboard\\(/, 'dashboard renderer must remain present');

console.log('RTI & PG pendency page: inline JavaScript syntax and startup checks passed.');
