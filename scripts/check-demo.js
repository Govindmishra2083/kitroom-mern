import { JSDOM } from 'jsdom';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';

const html = await readFile('Kitroom-demo.html', 'utf8');
const dom = new JSDOM(html, {
  runScripts: 'dangerously', pretendToBeVisual: true,
  beforeParse: window => Object.assign(window, { TextEncoder, TextDecoder, structuredClone }),
});
const { document } = dom.window;
const byText = (text, scope = document) => [...scope.querySelectorAll('button')].find(b => b.textContent.trim() === text);

async function waitFor(find) {
  for (let i = 0; i < 100; i++) {
    const element = find();
    if (element) return element;
    await delay(30);
  }
  throw new Error('Timed out waiting for ' + find);
}

try {
  assert.equal(document.querySelectorAll('script[src], link[href], img[src]').length, 0);
  const first = await waitFor(() => document.querySelector('article'));
  assert.equal(document.querySelectorAll('article').length, 8);
  assert.ok(first.textContent.includes('Mirrorless Camera'));
  byText('Check out', first).click();
  const field = await waitFor(() => document.querySelector('[name=borrower]'));
  field.value = 'Demo borrower';
  byText('Confirm checkout').click();
  await waitFor(() => byText('Return', first));
  assert.ok(first.textContent.includes(field.value));
  byText('Return', first).click();
  (await waitFor(() => byText('Confirm return'))).click();
  await waitFor(() => byText('Check out', first));
  byText('History').click();
  await waitFor(() => document.querySelector('.record'));
  assert.ok(document.querySelector('.record').textContent.includes(field.value));
  console.log('Offline demo passed inventory, checkout, return and history checks.');
} finally {
  dom.window.close();
}
