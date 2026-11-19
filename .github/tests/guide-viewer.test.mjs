import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { test } from 'node:test';

// Run locally with Playwright and its browsers installed. NODE_PATH may point to an existing installation.
const { chromium, firefox } = createRequire(import.meta.url)('playwright');
const guide = new URL('../../keycloak-sso/index.html#test', import.meta.url);

for (const [engine, launcher] of Object.entries({ chromium, firefox })) {
  test(`the guide shows readable test results and keeps zoom and keyboard controls usable in ${engine}`, async () => {
    const browser = await launcher.launch();
    try {
      for (const width of [390, 1280]) {
        const page = await browser.newPage({ viewport: { width, height: 844 } });
        try {
          await page.goto(guide.href);
          for (const protocol of ['oidc', 'saml']) {
            await page.locator(`[data-protocol-select="${protocol}"]`).click();
            const figure = page.locator(`#test figure[data-protocol="${protocol}"]`);
            const verdict = figure.locator('img');
            await verdict.scrollIntoViewIfNeeded();
            const readable = await verdict.evaluate(async image => {
              await image.decode();
              return image.currentSrc.endsWith('-tests-detail.png')
                && image.getBoundingClientRect().width >= image.naturalWidth * 0.75;
            });
            assert.ok(readable, `readable inline ${protocol} verdict at ${width}px`);
            const open = figure.locator('[data-enlarge]');
            await open.click();
            const dialog = page.getByRole('dialog');
            const image = dialog.locator('img');
            await image.evaluate(img => img.decode());
            assert.ok(await image.evaluate(img => img.width <= img.parentElement.clientWidth + 1));
            await dialog.getByRole('button', { name: 'Actual size' }).click();
            assert.ok(await image.evaluate(img => img.width === img.naturalWidth));
            await dialog.getByRole('button', { name: 'Fit to width' }).click();
            await page.keyboard.press('Escape');
            assert.ok(await open.evaluate(link => document.activeElement === link));
          }
        } finally { await page.close(); }
      }
    } finally { await browser.close(); }
  });
}
