import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import Header from './components/common/Header';
import Footer from './components/common/Footer';
import Home from './components/Home';
import ToolsPage from './components/tools/ToolsPage';
import Print3DCalculator from './components/tools/Print3DCalculator';
import Login from './components/auth/Login';
import ForgotPassword from './components/auth/ForgotPassword';
import ResetPassword from './components/auth/ResetPassword';
import ProductDescription from './components/tools/ProductDescription';
import RemoveBackground from './components/tools/RemoveBackground';
import VideoIdeas from './components/tools/VideoIdeas';
import ProtectedRoute from './components/auth/ProtectedRoute';
import PublicRoute from './components/auth/PublicRoute';
import ThemeToggle from './components/themeUI/ThemeToggle';
import { ThemeProvider } from './context/ThemeContext';
import { useAuthRefresh } from "./hooks/useAuthRefresh";
import WhatsappLinkGenerator from './components/tools/WhatsappLinkGenerator';
import QrGenerator from './components/tools/QrGenerator';
import LogoStamper from './components/tools/LogoStamper';
import InvoiceGenerator from './components/tools/InvoiceGenerator';
import PayrollCalculator from './components/tools/PayrollCalculator';
import QuotationGenerator from './components/tools/QuotationGenerator';
import AdScriptLoader from './components/adsence/AdScriptLoader';
import UserProfile from './components/auth/UserProfile';
import UserProfileDebug from './components/auth/UserProfileDebug';
import UserOrders from './components/auth/UserOrders';
import StorePage from './components/store/StorePage';
import Checkout from './components/Checkout';
import CheckoutSuccess from './components/CheckoutSuccess';
import { EcommerceProvider } from './context/EcommerceContext';
import StudioPage from './components/studio/StudioPage';
import ScriptGenerator from './components/studio/ScriptGenerator';
import VideoHook from './components/studio/VideoHook';
import ViralTitles from './components/studio/ViralTitles';
import YoutubeDescription from './components/studio/YoutubeDescription';
import CrowdfundingPage from './components/crowdfunding/CrowdfundingPage';
import SponsorsBar from './components/common/SponsorsBar';
import BusinessDashboard from './components/dashboard/BusinessDashboard';
import SuperAdminDashboard from './components/superadmin/SuperAdminDashboard';
import { CompanyProvider } from './context/CompanyContext';
import CoursesPage from './components/courses/CoursesPage';

// Layout que oculta Header/Footer/etc. cuando estamos en /dashboard
function AppLayout() {
  useAuthRefresh();
  const location = useLocation();
  const isDashboard  = location.pathname.startsWith('/dashboard');
  const isSuperAdmin = location.pathname.startsWith('/superadmin');

  if (isDashboard || isSuperAdmin) {
    return (
      <CompanyProvider>
        <Routes>
          <Route
            path="/dashboard/*"
            element={
              <ProtectedRoute>
                <BusinessDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/superadmin/*"
            element={
              <ProtectedRoute>
                <SuperAdminDashboard />
              </ProtectedRoute>
            }
          />
        </Routes>
      </CompanyProvider>
    );
  }

  return (
    <div className="flex-1 flex flex-col bg-[#f7f8fc] dark:bg-[#07070f] transition-colors duration-300 bg-grid-light dark:bg-grid">
      <Header />
      <main className={location.pathname === "/" ? "flex-1 w-full" : "flex-1 w-full max-w-screen-xl mx-auto px-4 py-8"}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/tienda" element={<StorePage />} />
          <Route path="/cursos" element={<CoursesPage />} />
          {/* Checkout antiguo (usaba el backend). La tienda ahora cierra pedidos por WhatsApp.
          <Route path="/checkout" element={<Checkout />} />
          <Route path="/checkout-success" element={<CheckoutSuccess />} />
          */}
          <Route path="/login" element={<PublicRoute><Login /></PublicRoute>} />
          <Route path="/forgot-password" element={<PublicRoute><ForgotPassword /></PublicRoute>} />
          <Route path="/reset-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
          <Route path="/change-password" element={<PublicRoute><ResetPassword /></PublicRoute>} />
          <Route path="/tools" element={<ToolsPage />} />
          <Route path="/tools/3d-print-calculator" element={<Print3DCalculator />} />
          <Route path="/profile" element={<ProtectedRoute><UserProfile /></ProtectedRoute>} />
          <Route path="/orders" element={<ProtectedRoute><UserOrders /></ProtectedRoute>} />
          <Route path="/profile-debug" element={<ProtectedRoute><UserProfileDebug /></ProtectedRoute>} />
          <Route path="/tools/product-description" element={<ProductDescription />} />
          <Route path="/tools/remove-background" element={<RemoveBackground />} />
          <Route path="/tools/video-ideas" element={<VideoIdeas />} />
          <Route path="/tools/whatsapp-link-generator" element={<WhatsappLinkGenerator />} />
          <Route path="/tools/qr-generator" element={<QrGenerator />} />
          <Route path="/tools/logo-stamper" element={<LogoStamper />} />
          <Route path="/tools/invoice-generator" element={<InvoiceGenerator />} />
          <Route path="/tools/payroll-calculator" element={<PayrollCalculator />} />
          <Route path="/tools/quotation-generator" element={<QuotationGenerator />} />
          {/* Studio */}
          <Route path="/studio" element={<StudioPage />} />
          <Route path="/studio/script" element={<ScriptGenerator />} />
          <Route path="/studio/hook" element={<VideoHook />} />
          <Route path="/studio/titles" element={<ViralTitles />} />
          <Route path="/studio/description" element={<YoutubeDescription />} />
          {/* Crowdfunding (antes /colabora: se redirige para no romper enlaces viejos) */}
          <Route path="/crowdfunding" element={<CrowdfundingPage />} />
          <Route path="/colabora" element={<Navigate to="/crowdfunding" replace />} />
        </Routes>
      </main>
      <ThemeToggle />
      <SponsorsBar />
      <Footer />
      <ToastContainer
        position="top-center"
        autoClose={5000}
        hideProgressBar={false}
        newestOnTop={false}
        closeOnClick
        rtl={false}
        pauseOnFocusLoss
        draggable
        pauseOnHover
        theme="light"
      />
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <AdScriptLoader />
      <EcommerceProvider>
        <Router>
          <AppLayout />
        </Router>
      </EcommerceProvider>
    </ThemeProvider>
  );
}

export default App;
