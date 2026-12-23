import { Toaster } from "@/components/ui/toaster";
import { ToastToaster } from "@/components/ui/toast-notifications";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ScrollToHash from "@/components/routing/ScrollToHash";
import useScrollDepthTracking from "@/hooks/useScrollDepthTracking";
import useTimeOnPageTracking from "@/hooks/useTimeOnPageTracking";
import useOutboundLinkTracking from "@/hooks/useOutboundLinkTracking";
import Index from "./pages/Index";
import Projekti from "./pages/Projekti";
import ProjektJavni from "./pages/ProjektJavni";
import Usluge from "./pages/Usluge";
import Izvodaci from "./pages/Izvodaci";
// Old Admin.tsx is deprecated and kept only as reference until the new panel is confirmed.
import AdminPanel from "./pages/admin/AdminPanel";
import Dashboard from "./pages/Dashboard";
import Prijava from "./pages/Prijava";
import ProtectedRoute from "./components/routing/ProtectedRoute";
import NotFound from "./pages/NotFound";
import ShareGallery from "./pages/ShareGallery";

const queryClient = new QueryClient();

const ScrollDepthTracker = () => {
  useScrollDepthTracking();
  useTimeOnPageTracking();
  useOutboundLinkTracking();
  return null;
};

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <ToastToaster />
      <BrowserRouter>
        <ScrollDepthTracker />
        <ScrollToHash />
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/projekti" element={<Projekti />} />
          <Route path="/projekti/:slug" element={<ProjektJavni />} />
          <Route path="/usluge" element={<Usluge />} />
          <Route path="/izvodaci" element={<Izvodaci />} />
          <Route path="/g/:token" element={<ShareGallery />} />
          <Route path="/prijava" element={<Prijava />} />
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/dashboard/*" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/admin/*" element={<ProtectedRoute><AdminPanel /></ProtectedRoute>} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
