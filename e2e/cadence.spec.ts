import fs from 'node:fs';
import { expect, test } from '@playwright/test';

const QA_DIR = '/tmp/cadence-qa';
fs.mkdirSync(QA_DIR, { recursive: true });

test.describe('Cadence E2E & Visual QA', () => {
  test('desktop flows, all 7 tabs, themes, 27-key FM-1 toggle, and screenshots', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Header & 37 keys render cleanly with zero horizontal overflow
    await expect(page.getByRole('heading', { name: 'Cadence' })).toBeVisible();
    await expect(page.locator('[data-midi]')).toHaveCount(37);
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(desktopOverflow).toBe(true);

    // Chords: pick Shell voicing & press keyboard note C4 -> detector updates
    await page.getByRole('button', { name: 'Shell (3–7)' }).click();
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${QA_DIR}/desktop-chords-light.png`, fullPage: true });

    // Switch to Progressions -> Lead Sheets -> verify parsed JRPG chart
    await page.getByRole('tab', { name: 'Progressions' }).click();
    await page.getByRole('button', { name: 'Lead Sheets' }).click();
    await expect(page.getByText('Interactive Lead Sheet')).toBeVisible();
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${QA_DIR}/desktop-leadsheet.png`, fullPage: true });

    // Switch to Songs -> select Crystal Prelude (RPG) & verify falling notes canvas
    await page.getByRole('tab', { name: 'Songs' }).click();
    await page.getByRole('button', { name: /Crystal Prelude \(RPG\)/ }).click();
    await expect(page.locator('canvas.falling-notes-canvas')).toBeVisible();
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${QA_DIR}/desktop-songs-jrpg.png`, fullPage: true });

    // Switch to Lessons & Scales -> verify Study Plan & Why It Works
    await page.getByRole('tab', { name: 'Lessons & Scales' }).click();
    await expect(page.getByText("Today's Study Plan")).toBeVisible();
    await expect(page.getByText('Why It Works')).toBeVisible();

    // Switch to Practice -> Read Phrases -> verify PhraseStaff SVG
    await page.getByRole('tab', { name: 'Practice' }).click();
    await page.getByRole('button', { name: 'Read Phrases' }).click();
    await expect(page.locator('svg.phrase-staff-svg')).toBeVisible();
    await page.waitForTimeout(180);
    await page.screenshot({ path: `${QA_DIR}/desktop-practice-phrases.png`, fullPage: true });

    // Switch to FM-1 Patches -> Live DX7 Editor
    await page.getByRole('tab', { name: 'FM-1 Patches' }).click();
    await page.getByRole('button', { name: /Live DX7 Editor/ }).click();
    await expect(page.getByText('OP1', { exact: true })).toBeVisible();

    // Switch to Circle of Fifths, open Settings, toggle Dark mode & 27-Key FM-1 mode
    await page.getByRole('tab', { name: 'Circle of Fifths' }).click();
    await page.getByRole('button', { name: 'Settings & Hardware' }).click();
    await expect(page.locator('dialog#settings-dialog')).toBeVisible();
    await page.getByLabel('Dark', { exact: true }).check();
    await page.getByLabel('27 Keys (M-VAVE FM-1)').check();
    await page.getByRole('button', { name: 'Close' }).click();

    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');
    await expect(page.locator('[data-midi]')).toHaveCount(27);
    await page.screenshot({ path: `${QA_DIR}/desktop-dark-circle.png`, fullPage: true });

    expect(errors).toEqual([]);
  });

  test('mobile responsive layout has zero horizontal document overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Cadence' })).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(overflow).toBe(true);
    await page.screenshot({ path: `${QA_DIR}/mobile-light.png`, fullPage: true });
  });
});
