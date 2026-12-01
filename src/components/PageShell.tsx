import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { setTabTitle, type DemoMeta } from '../demos/meta';
import { blurOnPointer, useShortcuts, type ShortcutMap } from '../hooks/useShortcuts';

export interface ShortcutHelp {
  keys: string;
  action: string;
}

interface Props {
  /** The demo's name (also the tab title) and caption. */
  demo: DemoMeta;
  seed: number;
  onNewSeed: () => void;
  shortcuts: ShortcutMap;
  help: ShortcutHelp[];
  controls: ReactNode;
  children: ReactNode;
}

export function PageShell({ demo, seed, onNewSeed, shortcuts, help, controls, children }: Props) {
  const [presenter, setPresenter] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const { title, caption } = demo;

  useEffect(() => setTabTitle(title), [title]);

  useShortcuts({
    ...shortcuts,
    p: () => setPresenter((v) => !v),
    '?': () => setShowHelp((v) => !v),
    Escape: () => {
      setShowHelp(false);
      setPresenter(false);
    },
  });

  return (
    <div className={`page${presenter ? ' presenter' : ''}`}>
      <header className="page-header">
        <div className="title-row">
          <h1 className="page-title">{title}</h1>
          <div className="header-tools">
          <span className="seed">Seed {seed}</span>
          <button type="button" className="link-button" onClick={onNewSeed} onPointerUp={blurOnPointer}>
            New seed
          </button>
          <button type="button" className="link-button" onClick={() => setShowHelp(true)} onPointerUp={blurOnPointer}>
            Shortcuts <span className="kbd">?</span>
          </button>
            <Link to="/">All demos</Link>
          </div>
        </div>
        <p className="page-caption">{caption}</p>
      </header>
      {children}
      <footer className="controls">{controls}</footer>
      {showHelp && (
        <div className="shortcuts-backdrop" onClick={() => setShowHelp(false)}>
          <div className="shortcuts" role="dialog" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
            <h2>Keyboard shortcuts</h2>
            <table>
              <tbody>
                {[...help, { keys: 'P', action: 'Presenter mode: show only the visuals and readouts' }, { keys: '?', action: 'Show or hide this list' }].map((h) => (
                  <tr key={h.keys}>
                    <td>{h.keys}</td>
                    <td>{h.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="hint">Esc closes this list and leaves presenter mode.</p>
          </div>
        </div>
      )}
    </div>
  );
}
