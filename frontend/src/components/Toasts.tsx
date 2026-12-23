import { useState, useEffect } from 'react';
import { create } from 'zustand';

interface Notification {
  id: number;
  title: string;
  desc: string;
  type: string;
}
let sequence = 0;
const useNotices = create<{ items: Notification[] }>(() => ({ items: [] }));
export function showToast(title: string, desc: string, type = 'info') {
  const item = { id: ++sequence, title, desc, type };
  useNotices.setState((s) => ({ items: [...s.items, item] }));
}
function Toast({ item }: { item: Notification }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const start = requestAnimationFrame(() => setVisible(true));
    const end = setTimeout(() => setVisible(false), 4200);
    const remove = setTimeout(
      () => useNotices.setState((s) => ({ items: s.items.filter((x) => x !== item) })),
      4600
    );
    return () => {
      cancelAnimationFrame(start);
      clearTimeout(end);
      clearTimeout(remove);
    };
  }, [item]);
  return (
    <div className={`toast toast-${item.type}${visible ? ' show' : ''}`}>
      <div className="toast-icon">{item.type === 'success' ? '✓' : item.type === 'reward' ? '⚡' : 'ℹ️'}</div>
      <div className="toast-content">
        <div className="toast-title">{item.title}</div>
        <div className="toast-desc">{item.desc}</div>
      </div>
    </div>
  );
}
export function Toasts() {
  const items = useNotices((s) => s.items);
  return (
    <div id="toast-container" className="toast-container" aria-live="polite">
      {items.map((item) => (
        <Toast key={item.id} item={item} />
      ))}
    </div>
  );
}
