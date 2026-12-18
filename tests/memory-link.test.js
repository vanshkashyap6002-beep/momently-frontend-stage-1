const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const { validateMemoryLink } = require('../web/js/memory-link');
test('preserves external URLs including exact query/fragment and casing', () => {
  for (const url of ['https://the-blooming.vercel.app/', 'https://Example.com/path?one=1&two=%2F#letter', 'https://chermo.in/memory/example']) assert.equal(validateMemoryLink(` ${url} `), url);
});
test('rejects unsafe and malformed destinations', () => {
  for (const value of ['', null, 'javascript:alert(1)', 'http://example.com', '//example.com', 'https://', 'https://user@example.com', 'https://example.com/a b']) assert.equal(validateMemoryLink(value), null);
});
test('admin exposes explicit publication, email and archive controls', () => {
 const source = fs.readFileSync(require.resolve('../web/js/admin-lifecycle.js'), 'utf8');
 assert.match(source, /data-action="publish"/); assert.match(source, /data-action="email"/);
 assert.match(source, /data-action="archive"/); assert.match(source, /data-action="restore"/);
 assert.match(source, /requestId:emailRequest/); assert.match(source, /if \(!confirm/);
 const editor=fs.readFileSync(require.resolve('../web/js/admin.js'),'utf8');
 assert.ok(!editor.includes('This memory is already published. Edit and update'));
 assert.match(editor, /recipientName: document/); assert.match(editor, /timeline: timelineRows/);
});
