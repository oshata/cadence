import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

function findLocalChromium(): string | undefined {
  const base = '/home/lrose/.cache/ms-playwright';
  if (!fs.existsSync(base)) return undefined;
  const entries = fs.readdirSync(base).filter((e) => e.startsWith('chromium-')).sort().reverse();
  for (const dir of entries) {
    const candidate64 = path.join(base, dir, 'chrome-linux64', 'chrome');
    if (fs.existsSync(candidate64)) return candidate64;
    const candidate = path.join(base, dir, 'chrome-linux', 'chrome');
    if (fs.existsSync(candidate)) return candidate;
  }
  return undefined;
}

const executablePath = findLocalChromium();

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: 'http://localhost:4173',
    headless: true,
    launchOptions: {
      executablePath,
      args: ['--no-sandbox', '--disable-setuid-sandbox'],
    },
  },
  webServer: {
    command: 'npm run preview -- --port 4173 --strictPort',
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 20_000,
  },
});
