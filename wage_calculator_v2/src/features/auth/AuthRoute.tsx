import { Navigate } from "react-router-dom";
import { useAuthUser } from "@/data/hooks";

export default function AuthRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuthUser();
  if (loading) return null;
  if (!user) return <Navigate to="/" replace />;
  return <>{children}</>;
}
