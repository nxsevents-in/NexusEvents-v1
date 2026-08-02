import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useEffect, Suspense, lazy } from 'react';
import { Toaster as Sonner } from "@/components/ui/sonner";
import './App.css';
import { DotmSquare12, loaderPlaygroundDefaults } from '@/components/ui/loader';
import { Header } from '@/components/Header';
import { MobileTabBar, MobileTabSpacer } from '@/components/MobileTabBar';

const Landing = lazy(() => import('./pages/Landing'));
const Auth = lazy(() => import('./pages/Auth'));
const Onboarding = lazy(() => import('./pages/Onboarding'));
const OAuthCallback = lazy(() => import('./pages/OAuthCallback'));
const SpotifyCallback = lazy(() => import('./pages/SpotifyCallback'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Explore = lazy(() => import('./pages/Explore'));
const PopularEvents = lazy(() => import('./pages/PopularEvents'));
const CreateEvent = lazy(() => import('./pages/CreateEvent'));
const EventDetails = lazy(() => import('./pages/EventDetails'));
const EventManage = lazy(() => import('./pages/EventManage'));
const CertificateConfig = lazy(() => import('@/pages/CertificateConfig'));
const EventCertificateView = lazy(() => import('@/pages/EventCertificateView'));
const EventAttendeesSpreadsheet = lazy(() => import('./pages/EventAttendeesSpreadsheet'));
const MyEvents = lazy(() => import('./pages/MyEvents'));
const CreateNexus = lazy(() => import('./pages/CreateNexus'));
const NexusPage = lazy(() => import('./pages/NexusPage'));
const NexusManage = lazy(() => import('./pages/NexusManage'));
const Settings = lazy(() => import('./pages/Settings'));
const UserInterestsPage = lazy(() => import('./pages/UserInterestsPage'));
const InterestCategory = lazy(() => import('./pages/InterestCategory'));
const TicketDemo = lazy(() => import('./pages/TicketDemo'));
const TicketView = lazy(() => import('./pages/TicketView'));
const Notifications = lazy(() => import('./pages/Notifications'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const AdminUsers = lazy(() => import('./pages/AdminUsers'));
const AdminEvents = lazy(() => import('./pages/AdminEvents'));
const AdminVerifications = lazy(() => import('./pages/AdminVerifications'));
const AdminReports = lazy(() => import('./pages/AdminReports'));
const AdminActivityLogs = lazy(() => import('./pages/AdminActivityLogs'));
const AdminSiteSettings = lazy(() => import('./pages/AdminSiteSettings'));
const Team = lazy(() => import('./pages/Team'));
const HelpCenter = lazy(() => import('./pages/HelpCenter'));
const HelpArticle = lazy(() => import('./pages/HelpArticle'));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'));
const TermsAndConditions = lazy(() => import('./pages/TermsAndConditions'));
const NotFound = lazy(() => import('./pages/NotFound'));
import AdminRoute from './components/AdminRoute';
import ProtectedRoute from './components/ProtectedRoute';
import InterestChecker from './components/InterestChecker';
import OnboardingGate from './components/OnboardingGate';

import { NotificationsProvider } from './contexts/NotificationsContext';
import { Footer } from './components/Footer';
import { notificationManager } from './utils/notifications';
// Import profile colors to ensure Tailwind includes them
import { allProfileColors } from './utils/profileUtils';

const ConditionalFooter = () => {
  // Don't render footer anywhere
  return null;
};

function App() {
  useEffect(() => {
    // Initialize notification system on app startup
    const initializeNotifications = async () => {
      try {
        // Process any stored notifications that might have been scheduled
        notificationManager.processStoredNotifications();

        // Register service worker for background notifications
        await notificationManager.registerServiceWorker();

      } catch (error) {
      }
    };

    // Initialize systems
    initializeNotifications();
  }, []);

  return (
    <Router>
      <NotificationsProvider>
        <InterestChecker>
          <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-black text-white">
              <div className="text-center" aria-live="polite">
                <DotmSquare12
                  size={loaderPlaygroundDefaults.size}
                  dotSize={loaderPlaygroundDefaults.dotSize}
                  speed={loaderPlaygroundDefaults.speed}
                  pattern={loaderPlaygroundDefaults.pattern}
                  dotShape={loaderPlaygroundDefaults.dotShape}
                  colorPreset={loaderPlaygroundDefaults.colorPreset}
                  customColor={loaderPlaygroundDefaults.customColor}
                  animated={loaderPlaygroundDefaults['states.animated']}
                  muted={loaderPlaygroundDefaults['states.muted']}
                  bloom={loaderPlaygroundDefaults['states.bloom']}
                  opacityBase={loaderPlaygroundDefaults['opacity.base']}
                  opacityMid={loaderPlaygroundDefaults['opacity.mid']}
                  opacityPeak={loaderPlaygroundDefaults['opacity.peak']}
                  className="mx-auto"
                />
                <span className="sr-only">Loading</span>
              </div>
            </div>
          }>
            <Header />
            <OnboardingGate>
            <Routes>
              <Route path="/" element={<Landing />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/onboarding" element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
              <Route path="/oauth-callback" element={<OAuthCallback />} />
              <Route path="/spotify/callback" element={<ProtectedRoute><SpotifyCallback /></ProtectedRoute>} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/explore" element={<Explore />} />
              <Route path="/popular" element={<PopularEvents />} />
              <Route path="/create-event" element={<ProtectedRoute><CreateEvent /></ProtectedRoute>} />
              <Route path="/event/:eventId" element={<EventDetails />} />
              <Route path="/event/:eventId/manage" element={<ProtectedRoute><EventManage /></ProtectedRoute>} />
              <Route path="/event/:eventId/manage/certificates" element={<ProtectedRoute><CertificateConfig /></ProtectedRoute>} />
              <Route path="/event/:eventId/certificate/:attendeeId?" element={<EventCertificateView />} />
              <Route path="/event/:eventId/attendees/spreadsheet" element={<ProtectedRoute><EventAttendeesSpreadsheet /></ProtectedRoute>} />
              <Route path="/my-events" element={<ProtectedRoute><MyEvents /></ProtectedRoute>} />

              {/* Nexus Routes */}
              <Route path="/nexus/create" element={<ProtectedRoute><CreateNexus /></ProtectedRoute>} />
              <Route path="/nexus/:slug" element={<NexusPage />} />
              <Route path="/nexus/:slug/manage" element={<ProtectedRoute><NexusManage /></ProtectedRoute>} />
              <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
              <Route path="/interests" element={<ProtectedRoute><UserInterestsPage /></ProtectedRoute>} />
              <Route path="/category/:category" element={<InterestCategory />} />
              <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
              <Route path="/ticket-demo" element={<TicketDemo />} />
              <Route path="/ticket/:eventId/:attendeeId?" element={<TicketView />} />
              <Route path="/team" element={<Team />} />
              <Route path="/help" element={<HelpCenter />} />
              <Route path="/help/article/:slug" element={<HelpArticle />} />
              <Route path="/privacy" element={<PrivacyPolicy />} />
              <Route path="/terms" element={<TermsAndConditions />} />

              {/* Admin Routes */}
              <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
              <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
              <Route path="/admin/events" element={<AdminRoute><AdminEvents /></AdminRoute>} />
              <Route path="/admin/verifications" element={<AdminRoute><AdminVerifications /></AdminRoute>} />
              <Route path="/admin/reports" element={<AdminRoute><AdminReports /></AdminRoute>} />
              <Route path="/admin/activity-logs" element={<AdminRoute><AdminActivityLogs /></AdminRoute>} />
              <Route path="/admin/site-settings" element={<AdminRoute><AdminSiteSettings /></AdminRoute>} />
              
              {/* 404 - catch-all */}
              <Route path="*" element={<NotFound />} />
            </Routes>
            <MobileTabSpacer />
            </OnboardingGate>
            <MobileTabBar />
          </Suspense>
        </InterestChecker>

        <ConditionalFooter />
        <Sonner richColors position="bottom-right" duration={2500} />
      </NotificationsProvider>
    </Router>
  );
}

export default App;
