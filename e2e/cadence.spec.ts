import fs from 'node:fs';
import { expect, test } from '@playwright/test';
import { createDemoMusicXml } from '../src/music/musicXmlParser';
import { createDemoMxlBytes } from '../src/music/mxlUnpacker';

const QA_DIR = '/tmp/cadence-qa';
fs.mkdirSync(QA_DIR, { recursive: true });

test.describe('Cadence E2E & Visual QA', () => {
  test('Simple Mode beginner flows, Hand Guide, 4-Chord Jam, and screenshots', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Header & 37 keys render cleanly in Beginner-First Simple Mode with zero horizontal overflow
    await expect(page.getByRole('heading', { name: 'Cadence' })).toBeVisible();
    await expect(page.locator('[data-midi]')).toHaveCount(37);
    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(desktopOverflow).toBe(true);

    // Simple Mode: Start Here interactive 4-step guide + Hand Finger Guide SVG + Clickable Daily Goal Ring & 7-Day Dots
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expect(page.getByText('Find Your Home Key (Middle C)')).toBeVisible();
    await expect(page.locator('svg.hand-guide-svg')).toBeVisible();
    await expect(page.locator('.practice-goal-pill')).toBeVisible();
    await expect(page.locator('.week-dots-strip .week-dot')).toHaveCount(7);
    await page.locator('.practice-goal-pill').click();
    await expect(page.locator('.practice-goal-pill')).toContainText('/ 10 min');
    await page.locator('.practice-goal-pill').click();
    await page.locator('.practice-goal-pill').click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-start.png`, fullPage: true });

    // Simple Mode: streamlined Sound & Keys popover (no pro FX rack clutter) + Sustain + Visual Beat Pulse + Record Clip
    await page.getByRole('button', { name: /Sound & Keys/ }).click();
    await expect(page.locator('#hud-controls-popover')).toBeVisible();
    await expect(page.getByText('Labels on Keys')).toBeVisible();
    await expect(page.getByText('Sustain (Let Notes Ring Out)')).toBeVisible();
    await expect(page.getByText('Visual Beat Pulse (1–2–3–4)')).toBeVisible();
    await expect(page.getByText('Chill Backing Beat')).toBeVisible();
    await expect(page.getByRole('button', { name: '● Record Clip' })).toBeVisible();
    await expect(page.getByText('Vaporwave FX Rack')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ring Out: Off' }).click();
    await expect(page.getByRole('button', { name: 'Ring Out: On' })).toBeVisible();
    await page.getByRole('button', { name: 'Pulse: Off' }).click();
    await expect(page.getByRole('button', { name: 'Pulse: On' })).toBeVisible();
    await page.waitForTimeout(120);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-popover.png`, fullPage: true });
    await page.getByRole('button', { name: 'Ring Out: On' }).click();
    await page.getByRole('button', { name: 'Pulse: On' }).click();
    await page.getByRole('button', { name: 'Done', exact: true }).click();

    // Simple Mode: Big Piano Zen Mode toggle + Jam Chord Trail
    await page.getByRole('button', { name: '⛶ Big Piano' }).click();
    await expect(page.getByRole('button', { name: '✕ Exit Big Piano' })).toBeVisible();
    await expect(page.getByText('Jam Chord Trail:')).toBeVisible();
    await page.waitForTimeout(140);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-big-piano.png`, fullPage: true });
    await page.getByRole('button', { name: '✕ Exit Big Piano' }).click();

    // Simple Mode: Easy Chords (4 plain-English moods, Right/Left Hand Guide, No-Wrong-Notes Jam & Print Cheat Sheet)
    await page.getByRole('tab', { name: 'Easy Chords' }).click();
    await expect(page.getByRole('button', { name: /Happy & Bright/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Sad & Emotional/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Dreamy & Chill/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Heroic & Hopeful/ })).toBeVisible();
    await expect(page.locator('svg.hand-guide-svg')).toBeVisible();
    await page.getByRole('button', { name: 'Left', exact: true }).click();
    await expect(page.getByText('Left Hand', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Right', exact: true }).click();
    await expect(page.getByText('3. Play a Real 4-Chord Song Loop')).toBeVisible();
    await expect(page.getByRole('button', { name: 'JRPG Ballad' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ghibli Nostalgia' })).toBeVisible();
    await expect(page.getByRole('button', { name: '80s Synthwave' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Upbeat', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Print Easy Cheat Sheet/ })).toBeVisible();
    await page.getByRole('button', { name: /Jam Over Loop/ }).click();
    await expect(page.getByText(/No-Wrong-Notes Jam!/)).toBeVisible();
    await expect(page.locator('.beat-pulse-dots')).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-jam.png`, fullPage: true });
    await page.getByRole('button', { name: /Stop Jam/ }).click();
    await page.getByRole('button', { name: /Save to My Loop/ }).click();
    await expect(page.getByRole('button', { name: /★ My Custom Loop \(1\/4\)/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Share My Loop/ })).toBeVisible();
    await page.getByRole('button', { name: 'Clear Custom' }).click();
    await page.getByRole('button', { name: /Sad & Emotional/ }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-chords.png`, fullPage: true });

    // Simple Mode: Play Songs (calm starter view + Saved Songs + White Keys Only + Song Preview + Parts)
    await page.getByRole('tab', { name: 'Play Songs' }).click();
    await expect(page.getByRole('button', { name: '▶ Play Song' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Preview Ode to Joy' })).toBeVisible();
    await page.getByRole('button', { name: 'Save Ode to Joy' }).click();
    await expect(page.getByRole('button', { name: '★ Saved (1)' })).toBeVisible();
    await page.getByRole('button', { name: 'Remove Ode to Joy from Saved' }).click();
    await page.locator('.preset-card', { hasText: '600 AD Wind Ballad' }).click();
    await expect(page.getByRole('button', { name: 'White Keys Only' })).toBeVisible();
    await page.getByRole('button', { name: 'White Keys Only' }).click();
    await expect(page.getByRole('button', { name: '✓ White Keys Only' })).toBeVisible();
    await page.getByRole('button', { name: '✓ White Keys Only' }).click();
    await page.locator('.preset-card', { hasText: 'Ode to Joy' }).click();
    await expect(page.getByRole('button', { name: 'One Hand (Easiest)' })).toBeVisible();
    await expect(page.getByText('Learn 4 Bars at a Time')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Part 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Part 1' }).click();
    await expect(page.getByRole('button', { name: 'Part 1' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('button', { name: /Build Speed Automatically/ })).toBeVisible();
    await page.getByRole('button', { name: /Build Speed Automatically/ }).click();
    await expect(page.getByRole('button', { name: /✓ Building Speed/ })).toBeVisible();
    await page.getByRole('button', { name: 'Full Song' }).click();
    await page.getByRole('button', { name: 'Both Hands (Easy Bass)' }).click();
    await expect(page.getByText('Left Hand (Blue bars)')).toBeVisible();
    await page.getByRole('button', { name: 'One Hand (Easiest)' }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-songs.png`, fullPage: true });

    // Simple Mode: Step-by-Step beginner lessons view + Echo the Tune Ear Game
    await page.getByRole('tab', { name: 'Step-by-Step' }).click();
    await expect(page.getByRole('button', { name: /Beginner Path/ })).toBeVisible();
    await expect(page.getByRole('button', { name: '▶ Hear Example' })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-lessons.png`, fullPage: true });
    await page.getByRole('button', { name: /Echo the Tune/ }).click();
    await expect(page.getByRole('heading', { name: 'Echo the Tune (By Ear)' })).toBeVisible();
    await expect(page.getByRole('button', { name: '▶ Play Tune' })).toBeVisible();
    await page.getByRole('button', { name: /Peek Hint/ }).click();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-echo.png`, fullPage: true });
    await page.getByRole('button', { name: /Find the Key!/ }).click();
    await expect(page.getByRole('button', { name: /Start 60s Warm-Up/ })).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-warmup.png`, fullPage: true });

    // Simple Mode: Connect Keyboard & Settings modal (3-step FM-1 setup check)
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Connect Keyboard & Settings' })).toBeVisible();
    await expect(page.getByText('1. Connect Your Keyboard (3-Step FM-1 / MIDI Setup)')).toBeVisible();
    await expect(page.getByText('Hear FM-1 Speakers Only')).toBeVisible();
    await page.waitForTimeout(150);
    await page.screenshot({ path: `${QA_DIR}/desktop-simple-settings.png`, fullPage: true });
    await page.getByRole('button', { name: 'Done', exact: true }).click();

    expect(errors).toEqual([]);
  });

  test('Full Studio 7-tab flows, themes, 27-key FM-1 toggle, and screenshots', async ({ page }) => {
    test.setTimeout(90000);
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('pageerror', (err) => {
      errors.push(`pageerror: ${err.message}`);
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/');

    // Switch to Full Studio via header toggle -> all 7 tabs & pro tools appear with zero regression
    await page.getByRole('button', { name: 'Full Studio', exact: true }).click();
    await expect(page.getByRole('tab')).toHaveCount(7);
    await page.getByRole('tab', { name: 'Chords' }).click();

    // Chords: pick Shell voicing & test Voice-Leading Arcs on substitution
    await page.getByRole('button', { name: 'Shell (3–7)' }).click();
    await page.getByRole('button', { name: 'Arcs' }).first().click();
    await expect(page.locator('svg.vl-svg')).toBeVisible();
    await page.screenshot({ path: `${QA_DIR}/desktop-chords-light.png` });

    // Switch to Progressions -> verify Voice-Leading Arcs & Accompaniment Pattern Coach -> Lead Sheets
    await page.getByRole('tab', { name: 'Progressions' }).click();
    await expect(page.locator('svg.vl-svg')).toBeVisible();
    await expect(page.getByRole('button', { name: /Practice Pattern in Songs/ })).toBeVisible();
    await page.locator('#comping-select').selectOption('synthwave');
    await page.getByRole('button', { name: 'Lead Sheets' }).click();
    await expect(page.getByText('Interactive Lead Sheet')).toBeVisible();
    await expect(page.getByRole('button', { name: /Practice Pattern in Songs/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Generate Chart/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Print / PDF' })).toBeVisible();
    await page.getByRole('button', { name: /Generate Chart/ }).click();

    // Verify Custom Builder has ✨ Inspire Me progression generator
    await page.getByRole('button', { name: 'Custom Builder' }).click();
    await expect(page.getByRole('button', { name: 'Generate Loop' })).toBeVisible();
    await page.getByRole('button', { name: 'Generate Loop' }).click();

    // Verify Phrase Looper / MIDI Riff Composer with Edit Grid, title, Count-in & Share Riff button
    await page.getByRole('button', { name: 'Phrase Looper' }).click();
    await expect(page.getByText('MIDI Riff Composer & Phrase Looper')).toBeVisible();
    await expect(page.locator('#riff-title-input')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Count-in On' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Share Riff/ })).toBeVisible();
    await page.getByRole('button', { name: 'Edit Grid' }).click();
    await expect(page.locator('.pianoroll-grid')).toBeVisible();
    await page.locator('.pr-cell').first().click();

    // Verify Improv Jam Playground (Scale + Guide-Tone highlighter)
    await page.getByRole('button', { name: 'Improv Jam' }).click();
    await expect(page.getByRole('button', { name: /Vaporwave Midnight/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /FF Crystal Dorian/ })).toBeVisible();

    // Switch back to Progressions Presets and test 1-click Practice Pattern in Songs
    await page.getByRole('button', { name: /Presets & Saved/ }).click();
    await expect(page.getByRole('button', { name: /Share Loop/ })).toBeVisible();
    await page.getByRole('button', { name: /Practice Pattern in Songs/ }).click();
    await expect(page.locator('canvas.falling-notes-canvas')).toBeVisible();

    // Switch to Songs -> check Search, Favorites, Vaporwave filter + Easy Bass toggle + JRPG Etudes
    await page.getByRole('tab', { name: 'Songs' }).click();
    await page.locator('#song-search-input').fill('Midnight');
    await expect(page.locator('.preset-card', { hasText: 'Midnight Mall 1989' })).toBeVisible();
    await page.getByRole('button', { name: 'Favorite Midnight Mall 1989' }).click();
    await page.locator('#song-search-input').fill('');
    await page.getByRole('button', { name: /★ Favorites \(1\)/ }).click();
    await expect(page.locator('.preset-card', { hasText: 'Midnight Mall 1989' })).toBeVisible();
    await page.getByRole('button', { name: /Vaporwave \(/ }).click();
    await expect(page.locator('.preset-card', { hasText: 'Midnight Mall 1989' })).toBeVisible();
    await expect(page.locator('.preset-card', { hasText: 'Neon Rain City Pop' })).toBeVisible();
    await page.getByRole('button', { name: 'Easy Bass' }).click();
    await expect(page.getByRole('button', { name: 'Easy Bass' })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Full', exact: true }).click();
    await page.getByRole('button', { name: /JRPG Etudes/ }).click();
    await expect(page.locator('.preset-card', { hasText: 'Starlight Piano Ballad' })).toBeVisible();
    await expect(page.locator('.preset-card', { hasText: 'Melancholy Ruins Nocturne' })).toBeVisible();
    await expect(page.locator('.preset-card', { hasText: 'Wind Across Eras' })).toBeVisible();
    await expect(page.locator('.preset-card', { hasText: 'Shoreline Celtic Waltz' })).toBeVisible();
    await page.locator('.preset-card', { hasText: 'Crystal Prelude (RPG)' }).click();
    await expect(page.locator('canvas.falling-notes-canvas')).toBeVisible();

    // Open collapsible Practice Tools disclosure -> Enable A-B Loop & Auto +5% Speed
    await page.locator('.tools-disclosure > summary').click();
    await page.getByRole('button', { name: /A–B Loop:/ }).click();
    await expect(page.getByRole('button', { name: 'A–B Loop: On' })).toBeVisible();
    await page.getByRole('button', { name: 'Auto +5% Speed' }).click();
    await expect(page.getByRole('button', { name: 'Auto +5% Speed' })).toHaveAttribute('aria-pressed', 'true');

    // Switch to Split View (scrolling Sheet Music + compact Falling Notes), enable Harmony Analyzer & Transpose
    await page.getByRole('button', { name: 'Split View' }).click();
    await page.getByRole('button', { name: /Harmony Analyzer:/ }).click();
    await expect(page.getByText(/Why This Song Works/)).toBeVisible();
    await page.getByRole('button', { name: 'Flow Mode' }).click();
    await expect(page.getByText(/Flow Mode Ready/)).toBeVisible();
    await page.getByRole('button', { name: 'Transpose song up 1 semitone' }).click();
    await expect(page.getByText('+1 st', { exact: true })).toBeVisible();
    await expect(page.locator('svg.song-sheet-svg')).toBeVisible();
    await expect(page.locator('canvas.falling-notes-canvas')).toBeVisible();
    await page.getByRole('button', { name: 'Original', exact: true }).click();
    await page.getByRole('button', { name: 'Wait-for-Me' }).click();
    await page.getByRole('button', { name: 'Falling Notes' }).click();

    // Test Focus Mode (Zen Practice)
    await page.getByRole('button', { name: 'Focus Mode' }).click();
    await expect(page.getByRole('button', { name: 'Exit Focus' })).toBeVisible();
    await page.getByRole('button', { name: 'Exit Focus' }).click();

    // Verify HUD Controls popover opens cleanly with Vaporwave FX Rack, Chord Pads, Backing Groove & Visualizer toggle
    await page.getByRole('button', { name: /Controls/ }).click();
    await expect(page.locator('#hud-controls-popover')).toBeVisible();
    await expect(page.locator('#hud-fx-preset')).toBeVisible();
    await page.locator('#hud-fx-preset').selectOption('vaporwave-vhs');
    await page.getByRole('button', { name: /Chord Pads/ }).click();
    await expect(page.locator('#hud-groove-select')).toBeVisible();
    await expect(page.getByRole('button', { name: /Visualizer/ })).toBeVisible();
    await page.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByLabel('Ambient audio visualizer')).toBeVisible();
    await expect(page.getByLabel('One-tap diatonic chord pads')).toBeVisible();
    // Toggle Chord Pads back off cleanly
    await page.getByRole('button', { name: /Controls/ }).click();
    await page.getByRole('button', { name: /Chord Pads/ }).click();
    await page.getByRole('button', { name: 'Done' }).click();

    // Verify "Open Chords in Lead Sheets" transfers harmony cleanly and switch back to Songs
    await page.getByRole('button', { name: 'Open Chords in Lead Sheets' }).click();
    await expect(page.getByText('Interactive Lead Sheet')).toBeVisible();
    await expect(page.locator('#lead-sheet-textarea')).toHaveValue(/\[Crystal Prelude \(RPG\)\]/);
    await page.getByRole('tab', { name: 'Songs' }).click();

    // Verify HUD Dynamics meter & Record Take button are present
    await expect(page.getByLabel('Touch dynamics velocity meter')).toBeVisible();
    await expect(page.getByRole('button', { name: /Rec Take/ })).toBeVisible();

    // Import compressed .mxl file -> Track & Hand Assignment picker -> import selected tracks
    const mxlBytes = await createDemoMxlBytes(createDemoMusicXml(), true);
    const fileInput = page.locator('input[type="file"][accept*=".mxl"]');
    await fileInput.setInputFiles({
      name: 'crystal-demo.mxl',
      mimeType: 'application/vnd.recordare.musicxml',
      buffer: Buffer.from(mxlBytes),
    });
    await expect(page.getByText('Track & Hand Assignment')).toBeVisible();
    await page.getByRole('button', { name: 'Import Selected Tracks' }).click();
    await expect(page.getByText(/Imported "Crystal Demo Score"/)).toBeVisible();

    // Switch Tone dropdown to Concert Grand (Sampled) and verify zero console errors
    await page.locator('#preset-select').selectOption('sampled');
    await expect(page.locator('#preset-select')).toHaveValue('sampled');
    await page.waitForTimeout(150);

    // Switch to Lessons & Scales -> verify Study Plan, JRPG Piano Craft & Hand Independence Lab
    await page.getByRole('tab', { name: 'Lessons & Scales' }).click();
    await expect(page.getByText("Today's Study Plan")).toBeVisible();
    await expect(page.getByText('Why It Works')).toBeVisible();
    await page.getByRole('button', { name: /^JRPG Piano Craft \(\d+\/4\)$/ }).click();
    await expect(page.getByRole('button', { name: /Chrono Cross 6\/8 Celtic Dorian/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /FF-Style Descending Bass Ballads/ })).toBeVisible();
    await page.getByRole('button', { name: 'Hand Independence' }).click();
    await expect(page.getByText('2-Against-3 Polyrhythm ("Nice Cup of Tea")')).toBeVisible();
    await page.getByRole('button', { name: 'Expression & Balance Coach' }).click();
    await expect(page.getByText('RH / LH Touch Balance')).toBeVisible();
    await expect(page.getByText('Crescendo (pp → ff)')).toBeVisible();

    // Switch to Practice -> Ear: Detective & Read Phrases (Grand Staff + Progressive Tiers)
    await page.getByRole('tab', { name: 'Practice' }).click();
    await page.getByRole('button', { name: 'Ear: Detective' }).click();
    await expect(page.getByText(/Play-It-By-Ear Detective/)).toBeVisible();
    await page.getByRole('button', { name: 'Read Phrases' }).click();
    await expect(page.locator('svg.phrase-staff-svg')).toBeVisible();
    await page.locator('#phrase-tier-select').selectOption('jrpg');
    await page.locator('#phrase-clef-select').selectOption('grand');

    // Switch to FM-1 Patches -> verify Vaporwave & JRPG starter DX7 patches, Browser Audition & Live DX7 Editor
    await page.getByRole('tab', { name: 'FM-1 Patches' }).click();
    await expect(page.getByText('CRYS BELL')).toBeVisible();
    await expect(page.getByText('CELT HARP')).toBeVisible();
    await expect(page.getByText('CHRONO PAD')).toBeVisible();
    await expect(page.getByText('VAPOR EP', { exact: true })).toBeVisible();
    await expect(page.getByText('NEON BRASS')).toBeVisible();
    await page.getByRole('button', { name: 'Audition VAPOR EP in browser' }).click();
    await page.getByRole('button', { name: 'Play Live' }).first().click();
    await expect(page.locator('#preset-select')).toHaveValue('dx7');

    // Verify Guided Practice Routine Timer opens, starts, and ends cleanly
    await page.getByRole('button', { name: /Routine/ }).click();
    await expect(page.locator('#routine-picker-popover')).toBeVisible();
    await page.locator('#routine-picker-popover').getByRole('button', { name: 'Start' }).first().click();
    await expect(page.getByLabel('Active guided practice routine')).toBeVisible();
    await page.getByRole('button', { name: 'End', exact: true }).click();
    await page.getByRole('tab', { name: 'FM-1 Patches' }).click();
    await page.getByRole('button', { name: /Live DX7 Editor/ }).click();
    await expect(page.getByText('OP1', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /Audition Edit/ })).toBeVisible();

    // Switch to Circle of Fifths, open Settings, verify rolled-chord grace & backup controls, toggle Dark & 27-Key
    await page.getByRole('tab', { name: 'Circle of Fifths' }).click();
    await page.getByRole('button', { name: 'Settings & Hardware' }).click();
    await expect(page.locator('dialog#settings-dialog')).toBeVisible();
    await expect(page.getByLabel(/Rolled-chord grace window/)).toBeChecked();
    await expect(page.getByLabel(/Hands-free Auto-Advance/)).toBeChecked();
    await expect(page.getByLabel(/MIDI Hardware Shortcuts/)).toBeChecked();
    await expect(page.getByLabel(/Live MIDI CC → FX Rack/)).toBeChecked();
    await expect(page.getByText('Quick-Start Studio Profiles (1-Click Setup)')).toBeVisible();
    await expect(page.getByLabel('Practice milestones')).toBeVisible();
    // Test Vaporwave Accent Palette switch
    await page.getByRole('button', { name: 'Crystal Chrono' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-palette', 'crystal-chrono');
    await page.getByRole('button', { name: 'Neon Magenta' }).click();
    await page.screenshot({ path: `${QA_DIR}/desktop-settings-wave13.png`, fullPage: true });
    await expect(page.getByRole('button', { name: 'Export Backup (.json)' })).toBeVisible();
    await expect(page.getByText('Restore Backup (.json)')).toBeVisible();
    // Verify Settings has Vaporwave / Classic Studio style selector, Light & Dark modes, and 27-Key FM-1 mode
    await expect(page.getByLabel('Vaporwave (Default)')).toBeChecked();
    await page.getByLabel('Light', { exact: true }).check();
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'light');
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
    await expect(page.getByText('Find Your Home Key (Middle C)')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    );
    expect(overflow).toBe(true);

    // All 4 Simple Mode tabs fit cleanly inside the 390px viewport with zero horizontal cutoff
    const allTabsFit = await page.evaluate(() => {
      const list = document.querySelector('.mode-tablist');
      if (!list) return false;
      const listRect = list.getBoundingClientRect();
      return Array.from(list.querySelectorAll('[role="tab"]')).every((t) => {
        const r = t.getBoundingClientRect();
        return r.left >= listRect.left - 1 && r.right <= listRect.right + 1;
      });
    });
    expect(allTabsFit).toBe(true);

    // Middle C (MIDI 60) is auto-centered inside the piano scroller on mobile
    const middleCVisible = await page.evaluate(() => {
      const scroller = document.querySelector('.piano-scroller');
      const key = document.querySelector('[data-midi="60"]');
      if (!scroller || !key) return false;
      const sr = scroller.getBoundingClientRect();
      const kr = key.getBoundingClientRect();
      return kr.left >= sr.left - 2 && kr.right <= sr.right + 2;
    });
    expect(middleCVisible).toBe(true);

    await page.screenshot({ path: `${QA_DIR}/mobile-simple.png`, fullPage: true });
  });
});
