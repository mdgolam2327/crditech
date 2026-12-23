import { Header } from './layouts/Header';
import { Banner, EnrollmentDialog, Footer } from './layouts/Shell';
import { AuthDialog } from './components/AuthDialog';
import { Wallet } from './components/Wallet';
import { Toasts } from './components/Toasts';
import { UploadDialog } from './components/UploadDialog';
import { LiveDialog } from './components/LiveDialog';
import { ActionDialogs } from './components/VideoActions';
import { Marketplace } from './pages/Marketplace';
import { SponsorLounge } from './pages/SponsorLounge';
import { Classroom, MiniPlayer } from './pages/Classroom';
import { Profile } from './pages/Profile';
import { PublishDialog } from './pages/TeacherStudio';
import { useApplication } from './hooks/useApplication';
import { useDismiss } from './hooks/useDismiss';
import { useUI } from './store/ui';
import type { View } from './types/domain';

function Panel({ name, children }: { name: View; children: React.ReactNode }) {
  const active = useUI((s) => s.view === name);
  return (
    <section className={active ? 'view-panel active-view' : 'view-panel'} id={'view-' + name}>
      {children}
    </section>
  );
}
export default function App() {
  useApplication();
  useDismiss();
  return (
    <>
      <Toasts />
      <Header />
      <Banner />
      <main className="main-container" id="app-viewport">
        <Panel name="marketplace">
          <Marketplace />
        </Panel>
        <Panel name="classroom">
          <div id="classroom-mount">
            <Classroom />
          </div>
        </Panel>
        <Panel name="sponsors">
          <div id="sponsor-mount">
            <SponsorLounge />
          </div>
        </Panel>
        <Panel name="profile">
          <Profile />
        </Panel>
      </main>
      <UploadDialog />
      <LiveDialog />
      <EnrollmentDialog />
      <PublishDialog />
      <Wallet />
      <AuthDialog />
      <Footer />
      <MiniPlayer />
      <ActionDialogs />
    </>
  );
}
