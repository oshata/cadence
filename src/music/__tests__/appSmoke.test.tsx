import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';

describe('App SSR smoke render', () => {
  it('renders landmarks, 7 tabs, 37 piano keys, Grand Staff, and BLE/USB MIDI settings', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('<header');
    expect(html).toContain('<main');
    expect(html).toContain('<footer');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Circle of Fifths');
    expect(html).toContain('Songs');
    expect(html).toContain('Lessons &amp; Scales');
    expect(html).toContain('Practice');
    expect(html).toContain('FM-1 Patches');
    expect(html).toContain('In Flashcards');
    expect(html).toContain('<dialog id="settings-dialog"');
    expect(html).toContain('M-VAVE FM-1');
    expect(html).toContain('class="grand-staff-svg');

    // Verify all 37 piano keys from C3 (48) through C6 (84)
    for (let midi = 48; midi <= 84; midi++) {
      expect(html).toContain(`data-midi="${midi}"`);
    }
    expect(html).not.toContain('data-midi="47"');
    expect(html).not.toContain('data-midi="85"');
  });
});
