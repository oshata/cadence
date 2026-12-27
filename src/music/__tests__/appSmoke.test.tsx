import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { App } from '../../App';

describe('App SSR smoke render', () => {
  it('renders beginner-first Simple Mode by default with 4 calm tabs, Start Here, Full Studio toggle, and 37 piano keys', () => {
    const html = renderToStaticMarkup(<App />);

    expect(html).toContain('<header');
    expect(html).toContain('<main');
    expect(html).toContain('<footer');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('Start Here');
    expect(html).toContain('Play Songs');
    expect(html).toContain('Easy Chords');
    expect(html).toContain('Step-by-Step');
    expect(html).toContain('Full Studio');
    expect(html).toContain('Find Your Home Key (Middle C)');
    expect(html).toContain('<dialog id="settings-dialog"');
    expect(html).toContain('M-VAVE FM-1');

    // Verify all 37 piano keys from C3 (48) through C6 (84)
    for (let midi = 48; midi <= 84; midi++) {
      expect(html).toContain(`data-midi="${midi}"`);
    }
    expect(html).not.toContain('data-midi="47"');
    expect(html).not.toContain('data-midi="85"');
  });
});
