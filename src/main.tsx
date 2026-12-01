import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/global.css';

/**
 * Draw nothing until Poppins has loaded (at most 2 s), so text never reflows
 * when the font swaps in and label widths are measured in the real font.
 */
async function fontsReady(): Promise<void> {
  if (!document.fonts) return;
  const weights = [400, 500, 600, 700];
  const load = Promise.all(weights.map((w) => document.fonts.load(`${w} 16px Poppins`))).then(() => undefined);
  const cap = new Promise<void>((resolve) => setTimeout(resolve, 2000));
  await Promise.race([load, cap]).catch(() => undefined);
}

fontsReady().then(() => {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
