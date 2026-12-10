import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import Header from './shared/Header';
import Footer from './shared/Footer';
import Homepage from './public-website/Homepage';
import AppsPage from './public-website/AppsPage';
import AppDetailPage from './public-website/AppDetailPage';
import StudioPage from './public-website/StudioPage';
import PricingPage from './public-website/PricingPage';
import DownloadPage from './public-website/DownloadPage';
import SupportPage from './public-website/SupportPage';
import TutorialsPage, { TutorialDetailPage } from './public-website/TutorialsPage';
import NewsPage, { NewsDetailPage } from './public-website/NewsPage';
import FaqPage from './public-website/FaqPage';
import PressPage from './public-website/PressPage';
import LaunchPage from './public-website/LaunchPage';
import AdminPage from './admin-panel/AdminPage';
import NotFoundPage from './public-website/NotFoundPage';
import { getSiteSettings } from './shared/data';
import { useActivityTracking } from './shared/analytics';
import { applySeo } from './shared/seo';

function ActivityTracker() {
  useActivityTracking();
  return null;
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  return null;
}

function SeoUpdater() {
  const { pathname } = useLocation();
  useEffect(() => {
    applySeo(pathname);
  }, [pathname]);
  return null;
}

export default function App() {
  // Website brand accent from site_settings (Admin-editable later).
  useEffect(() => {
    let alive = true;
    getSiteSettings().then((s) => {
      if (alive && s.accentColor) {
        document.documentElement.style.setProperty('--accent', s.accentColor);
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <BrowserRouter>
      <ScrollToTop />
      <SeoUpdater />
      <ActivityTracker />
      <Header />
      <main>
        <Routes>
          <Route path="/" element={<Homepage />} />
          <Route path="/apps" element={<AppsPage />} />
          <Route path="/apps/:slug" element={<AppDetailPage />} />
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/download" element={<DownloadPage />} />
          <Route path="/support" element={<SupportPage />} />
          <Route path="/tutorials" element={<TutorialsPage />} />
          <Route path="/tutorials/:slug" element={<TutorialDetailPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/news/:slug" element={<NewsDetailPage />} />
          <Route path="/faq" element={<FaqPage />} />
          <Route path="/press-kit" element={<PressPage />} />
          <Route path="/launch" element={<LaunchPage />} />
          <Route path="/admin" element={<AdminPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>
      <Footer />
    </BrowserRouter>
  );
}
