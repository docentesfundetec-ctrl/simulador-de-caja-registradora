import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { guidedLevels, freeLevels } from '../src/scenarios.js';

await mkdir('test-results', { recursive: true });
const browser = await chromium.launch({ channel: process.env.CI ? undefined : 'chrome', headless: true });
const errors = [];
const page = await browser.newPage();
page.setDefaultTimeout(10000);
page.on('pageerror', error => errors.push(error.message));
page.on('response', response => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
await page.route('**/*', route => {
  const url = route.request().url();
  return url.startsWith('http://127.0.0.1:4173/') || url.startsWith('file:') || url.startsWith('data:') ? route.continue() : route.abort();
});
const open = () => page.goto('http://127.0.0.1:4173');
const mobile = () => page.viewportSize().width < 768;
const keypad = () => page.locator(mobile() ? '.mobile-keypad' : '.desktop-keypad');
async function digits(value) {
  for (const digit of String(value)) await keypad().getByRole('button', { name: digit, exact: true }).click();
}
async function action(name) {
  const names = mobile() ? { ra: 'RA · Ingreso', po: 'PO · Salida', qty: 'Cantidad ×', subtotal: 'Subtotal / NS', void: 'VOID · Anular', clear: 'C', total: 'TOTAL' } : { ra: 'chk/RA', po: 'chg/PO', qty: 'qty/time', subtotal: '#/ST/NS', void: 'void', clear: 'C', total: 'TOTAL' };
  await keypad().getByRole('button', { name: names[name], exact: mobile() || name === 'clear' }).click();
}
async function dept(id) {
  await keypad().getByRole('button', { name: mobile() ? `DEP ${id}` : `${id}/${id + 8}` }).click();
}
async function mode(name) { await page.getByRole('button', { name, exact: true }).click(); }
async function evaluate(success = true) {
  await page.getByRole('button', { name: 'Evaluar Acción' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.waitFor();
  assert.ok(await dialog.getByRole('heading', { name: success ? /Aprobado|Terminado/ : 'Error Operativo' }).isVisible());
}
async function noOverflow(label) {
  const result = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }));
  assert.ok(result.scroll <= result.width + 1, `${label}: desbordamiento ${JSON.stringify(result)}`);
}
try {
  for (const [width, height] of [[320,568], [360,800], [390,844], [412,915], [667,375], [768,1024], [1024,768], [1366,768]]) {
    await page.setViewportSize({ width, height });
    await open();
    console.log(`Comprobando ${width}×${height}`);
    await noOverflow(`menú ${width}`);
    await page.getByRole('button', { name: 'Entrar a Caja' }).click();
    await noOverflow(`caja ${width}`);
    const keyboard = keypad();
    assert.ok(await keyboard.isVisible());
    const rect = await keyboard.boundingBox();
    assert.ok(rect.x >= 0 && rect.x + rect.width <= width + 1, `Teclado recortado ${width}`);
    if (mobile()) {
      const bounds = await keyboard.getByRole('button', { name: '7', exact: true }).boundingBox();
      assert.ok(bounds.width >= 44 && bounds.height >= 44, `Tecla pequeña ${width}`);
      await page.getByRole('button', { name: 'Ver recibo' }).click();
      assert.ok(await page.locator('.receipt-paper').isVisible());
      await page.getByRole('button', { name: 'Manual', exact: true }).click();
      assert.ok(await page.getByRole('heading', { name: 'Manual Rápido' }).isVisible());
      await page.getByRole('button', { name: 'Cerrar', exact: true }).click();
      await page.getByRole('button', { name: 'Ocultar recibo' }).click();
    }
    await page.screenshot({ path: `test-results/caja-${width}.png`, fullPage: true });
    console.log(`Visualización y controles: ${width}×${height} OK`);
  }

  for (const [game, levels, width] of [['Iniciar Tutorial', guidedLevels, 390], ['Iniciar Evaluación', freeLevels, 1366]]) {
    await page.setViewportSize({ width, height: 844 });
    await open();
    await page.getByRole('button', { name: game }).click();
    for (let i = 0; i < levels.length; i++) {
      const level = levels[i];
      if (i === 0) {
        // A wrong completed deposit must be rolled back before retrying.
        await digits(123); await action('ra'); await evaluate(false);
        await page.getByRole('button', { name: 'Corregir Error' }).click();
      }
      if (game === 'Iniciar Tutorial' && (i === 1 || i === 2)) {
        // The right total alone cannot pass a wrong department or unit count.
        await digits(level.expected.total);
        await dept(i === 1 ? 4 : 3);
        await action('subtotal'); await digits(level.expected.tendered); await action('total');
        await evaluate(false);
        await page.getByRole('button', { name: 'Corregir Error' }).click();
      }
      if (level.type === 'ra' || level.type === 'po') {
        await digits(level.expected.amount); await action(level.type);
      } else if (level.type === 'report_z') {
        await mode('z'); await action('total');
        const report = await page.locator('.receipt-content').textContent();
        assert.ok(report.includes(width === 390 ? '167.500' : '221.500'), `Saldo incorrecto: ${report}`);
      } else {
        if (level.type === 'sale_with_void') { await digits(6000); await dept(4); await action('void'); }
        // Exercise qty on both turns, and payment replacement after subtotal.
        const quantity = level.expected.quantity || (i === 2 ? 4 : 1);
        if (quantity > 1) {
          await digits(quantity); await action('qty');
          await digits(level.expected.total / quantity);
        } else await digits(level.expected.total);
        await dept(level.expected.department || 2); await action('subtotal');
        await digits(level.expected.tendered); await action('total');
        assert.ok((await page.locator('.lcd').textContent()).includes(String(level.expected.tendered - level.expected.total)));
      }
      // A second click must never duplicate a completed operation.
      const receiptBefore = await page.locator('.receipt-content').textContent();
      await action('total');
      assert.equal(await page.locator('.receipt-content').textContent(), receiptBefore);
      await evaluate();
      if (i < levels.length - 1) await page.getByRole('button', { name: 'Siguiente Caso' }).click();
      else await page.getByRole('dialog').getByRole('button', { name: 'Volver al Menú' }).click();
    }
    console.log(`${game}: 12 eventos, reintento, bloqueo de duplicados y cierre correcto OK`);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await open(); await page.getByRole('button', { name: 'Entrar a Caja' }).click();
  // Negative balances, incomplete sales and insufficient payments.
  await digits(100); await action('po');
  assert.ok((await page.locator('.lcd').textContent()).includes('ERROR'));
  await action('clear'); await digits(100000); await action('ra');
  await digits(3500); await dept(2); await digits(1000); await action('total');
  assert.ok((await page.locator('.lcd').textContent()).includes('ERROR'));
  await action('clear'); await action('subtotal'); await digits(10000); await action('total');
  assert.ok((await page.locator('.lcd').textContent()).includes('6500'));
  await digits(2000); assert.ok((await page.locator('.lcd').textContent()).includes('2000'));
  await dept(2); await action('total');
  await mode('x'); await action('total'); await action('total');
  assert.equal((await page.locator('.receipt-content').textContent()).match(/105\.500/g).length, 2);
  await mode('z'); await action('total'); await mode('x'); await action('total');
  assert.ok((await page.locator('.receipt-content').textContent()).replace(/\s/g, '').includes('EFECTIVOENCAJA$0'));
  console.log('Sandbox: salida sin saldo, pago insuficiente, nueva venta, X y Z OK');

  // Opening index directly remains supported, even when external requests are blocked.
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await page.getByRole('button', { name: 'Entrar a Caja' }).click();
  assert.ok(await keypad().isVisible());
  console.log('Apertura local de index.html sin CDN OK');
  assert.deepEqual(errors, []);
} finally { await browser.close(); }
