'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const htmlPath = path.join(__dirname, '..', 'office-directory.html');
const html = fs.readFileSync(htmlPath, 'utf8');
const scripts = Array.from(html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script\s*>/gi))
  .map(match => match[1])
  .filter(source => source.trim());

assert.equal(scripts.length, 1, 'Office Directory must keep one inline application script');
for (const [index, source] of scripts.entries()) {
  assert.ok(source.trim(), `inline script ${index + 1} must not be empty`);
  assert.doesNotThrow(() => new Function(source), `inline script ${index + 1} must parse`);
}

assert.match(html, /async function load\(\)\{const r=await jsonp\('ipDirectoryBootstrap'/,
  'initial directory data must use the read-only JSONP bootstrap');
const directoryLoad = html.match(/async function load\(\)[\s\S]*?function fillParents/);
assert.ok(directoryLoad, 'the primary directory loader must remain present');
assert.doesNotMatch(directoryLoad[0], /loadAudit\(\)/,
  'audit history must not block the directory first render');
assert.match(html, /function setupDirectoryLazyLoads\(\)/,
  'secondary directory panels must have a lazy-loading setup');
assert.match(html, /new IntersectionObserver\(/,
  'RTI authority register must load near the point of use');
assert.match(html, /auditDisclosure\.addEventListener\('toggle'/,
  'audit history must load only when its disclosure is opened');
assert.match(html, /await load\(\);setupDirectoryLazyLoads\(\)/,
  'lazy observers must be attached after the primary directory is rendered');
assert.match(html, /<link rel="preconnect" href="https:\/\/script\.google\.com"/,
  'the Apps Script connection should be warmed before the first request');
console.log('Office Directory performance smoke check passed.');
