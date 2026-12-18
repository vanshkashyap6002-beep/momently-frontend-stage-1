const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../web');
const pages = ['', 'admin', 'memory'].flatMap(dir => fs.readdirSync(path.join(root, dir)).filter(f => f.endsWith('.html')).map(f => path.join(dir, f)));
for (const entry of fs.readdirSync(path.join(root,'memory-studio'), {withFileTypes:true})) {
  if (entry.isDirectory()) pages.push(path.join('memory-studio',entry.name,'index.html'));
  else if (entry.name.endsWith('.html')) pages.push(path.join('memory-studio',entry.name));
}
test('all frontend scripts and inline scripts parse', () => {
  for (const name of fs.readdirSync(path.join(root, 'js')).filter(f => f.endsWith('.js'))) new vm.Script(fs.readFileSync(path.join(root, 'js', name), 'utf8'), { filename: name });
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) if (!/type=["']application\/ld\+json/.test(match[1])) new vm.Script(match[2], { filename: page });
  }
});
test('static local HTML resources and navigation targets exist', () => {
  const missing = [];
  const { rewrites } = JSON.parse(fs.readFileSync(path.join(root, "../vercel.json"), "utf8"));
  for (const page of pages) {
    const html = fs.readFileSync(path.join(root, page), 'utf8');
    for (const match of html.matchAll(/(?:href|src)=["']([^"']+)["']/g)) {
      const target = match[1].split(/[?#]/)[0];
      if (!target || /^(?:[a-z]+:|\/\/)/i.test(target) || target.includes('${')) continue;
      const local = target.startsWith('/') ? path.join(root, target) : path.resolve(root, path.dirname(page), target);
      const rewrite = rewrites.find(rule => rule.source === target);
      if (!fs.existsSync(local) && !(rewrite && fs.existsSync(path.join(root, rewrite.destination)))) missing.push(`${page}: ${target}`);
    }
  }
  assert.deepEqual(missing, []);
});
