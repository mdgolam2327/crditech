import { create } from 'zustand';
import type { Dialog, View } from '../types/domain';
interface UI {
  view: View;
  dialog: Dialog;
  version: number;
}
export const useUI = create<UI>(() => ({ view: 'marketplace', dialog: null, version: 0 }));
export const openDialog = (dialog: Dialog) => useUI.setState({ dialog });
export const closeDialog = () => openDialog(null);
export const invalidate = () => useUI.setState((s) => ({ version: s.version + 1 }));
