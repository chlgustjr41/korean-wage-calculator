import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppShell from "@/components/AppShell";
import AuthRoute from "@/features/auth/AuthRoute";
import LoginPage from "@/features/auth/LoginPage";
import ConfigListPage from "@/features/configs/ConfigListPage";
import ConfigEditorPage from "@/features/configs/ConfigEditorPage";
import WorkersPage from "@/features/workers/WorkersPage";
import RuleBuilderPage from "@/features/rules/RuleBuilderPage";
import SchedulePage from "@/features/schedule/SchedulePage";
import { PayrollPlaceholder } from "@/features/placeholders";

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LoginPage />} />
          <Route
            path="/app"
            element={
              <AuthRoute>
                <AppShell />
              </AuthRoute>
            }
          >
            <Route index element={<Navigate to="settings" replace />} />
            <Route path="settings" element={<ConfigListPage />} />
            <Route path="settings/:configId" element={<ConfigEditorPage />} />
            <Route path="settings/:configId/rules/:index" element={<RuleBuilderPage />} />
            <Route path="rules/new" element={<RuleBuilderPage />} />
            <Route path="rules/:ruleId" element={<RuleBuilderPage />} />
            <Route path="workers" element={<WorkersPage />} />
            <Route path="schedule" element={<SchedulePage />} />
            <Route path="payroll" element={<PayrollPlaceholder />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
