import { useEffect } from 'react';
import { auth } from '../services/auth';
import { state } from '../store/state';
import { useUI, invalidate } from '../store/ui';
import {
  disconnectViewerFromStream,
  initLiveRealtimeSync,
  disconnectRealtime,
  isHostActivelyLive,
  pauseHostBroadcast,
} from '../services/liveStream';
import { dockVideoToMiniPlayer, removeFloatingMiniPlayer } from '../pages/Classroom';
import { openSettingsPage } from '../pages/Profile';
import { showToast } from '../components/Toasts';
import type { Navigate } from '../types/domain';

export const navigateTo: Navigate = (view) => {
  const previous = useUI.getState().view;
  if (previous === 'classroom' && view !== 'classroom') {
    if (isHostActivelyLive()) void pauseHostBroadcast('navigated-away');
    else disconnectViewerFromStream();
  }
  if (view === 'studio') return;
  if (view === 'settings') {
    openSettingsPage();
    return;
  }
  if (view === 'classroom') removeFloatingMiniPlayer(false);
  else if (!isHostActivelyLive()) dockVideoToMiniPlayer();
  useUI.setState((s) => ({ view, version: s.version + 1 }));
  window.scrollTo({ top: 0, behavior: 'smooth' });
};
export function useApplication() {
  useEffect(() => {
    window.showToast = showToast;
    window.navigateTo = navigateTo;
    const unsubscribeState = state.subscribe(invalidate);
    const unsubscribeAuth = auth.subscribe(invalidate);
    let disposed = false;
    let welcome: ReturnType<typeof setTimeout>;
    async function initialize() {
      await auth.checkSession();
      if (disposed) return;
      initLiveRealtimeSync();
      void state.loadCoursesFromDB();
      const id = new URLSearchParams(window.location.search).get('video');
      if (id) {
        state.activeCourseId = id;
        void state.recordCourseView(id);
        navigateTo('classroom');
      }
      welcome = setTimeout(() => {
        if (auth.isAuthenticated())
          showToast(
            'Welcome Back, ' + auth.user.fullName + '!',
            'Your profile and credits are connected.',
            'success'
          );
        else
          showToast(
            'Welcome to Crditeach!',
            'Teach to learn, earn credits, and unlock ad-free courses.',
            'reward'
          );
      }, 600);
    }
    void initialize();
    return () => {
      disposed = true;
      clearTimeout(welcome);
      unsubscribeAuth();
      unsubscribeState();
      disconnectRealtime();
    };
  }, []);
}
