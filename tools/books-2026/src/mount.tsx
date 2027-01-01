import './styles.css';
import { createRoot } from 'react-dom/client';
import { App } from './App';

export function mount(el: HTMLElement, embedded: boolean) {
  const root = createRoot(el);
  root.render(<App embedded={embedded} />);
  return () => root.unmount();
}
