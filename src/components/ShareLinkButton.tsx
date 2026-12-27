import { useEffect, useRef, useState } from 'react';

interface ShareLinkButtonProps {
  label?: string;
  getShareUrl: () => string;
  disabled?: boolean;
  onCopied?: (url: string) => void;
}

function legacyCopyFallback(text: string): boolean {
  const prevFocus = document.activeElement as HTMLElement | null;
  const field = document.createElement('textarea');
  field.value = text;
  field.setAttribute('readonly', '');
  field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
  document.body.append(field);
  field.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    field.remove();
    prevFocus?.focus?.({ preventScroll: true });
  }
}

let lastStatusMessage = '';

export function ShareLinkButton({
  label = 'Share Link',
  getShareUrl,
  disabled = false,
  onCopied,
}: ShareLinkButtonProps) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [statusText, setStatusText] = useState('');
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  const handleCopy = async () => {
    const url = getShareUrl();
    if (!url) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      } else {
        ok = legacyCopyFallback(url);
      }
    } catch {
      ok = legacyCopyFallback(url);
    }

    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    let msg = ok ? 'Copied link' : 'Copy failed';
    if (msg === lastStatusMessage) msg += '\u00A0';
    lastStatusMessage = msg;

    setState(ok ? 'copied' : 'failed');
    setStatusText(msg);
    if (ok) onCopied?.(url);

    timerRef.current = window.setTimeout(() => {
      setState('idle');
      setStatusText('');
      timerRef.current = null;
    }, 2400);
  };

  return (
    <span className="share-copy-wrap">
      <button
        type="button"
        className="btn btn-sm"
        disabled={disabled}
        data-copied={state === 'copied' ? '' : undefined}
        data-failed={state === 'failed' ? '' : undefined}
        onClick={() => void handleCopy()}
      >
        <span aria-hidden="true">{state === 'copied' ? '✓' : '↗'}</span>{' '}
        {state === 'copied' ? 'Link Copied' : label}
      </button>
      <span className="share-copy-status visually-hidden" role="status">
        {statusText}
      </span>
    </span>
  );
}
