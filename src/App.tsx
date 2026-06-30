import { useEffect } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppRoutes } from "./routes/AppRoutes";
import { GlobalErrorBoundary } from "./components/error-boundaries/GlobalErrorBoundary";
import { useAuthStore } from "@/stores/useAuthStore";

const queryClient = new QueryClient();

const App = () => {
  const initAuth = useAuthStore((s) => s.initAuth);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  return (
    <QueryClientProvider client={queryClient}>
      <GlobalErrorBoundary>
        <TooltipProvider>
          <Toaster />
          <Sonner position="top-center" theme="dark" closeButton />
          <AppRoutes />
        </TooltipProvider>
      </GlobalErrorBoundary>
    </QueryClientProvider>
  );
};

export default App;

