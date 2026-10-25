import { NavLink, Outlet } from "react-router-dom";
import { Toaster } from "sonner";
import { Button } from "@/components/ui/button";
import { LOCAL_MODE, logout } from "@/data/firebase";
import { useAuthUser } from "@/data/hooks";
import { cn } from "@/lib/utils";

const NAV = [
  { to: "/app/settings", label: "설정" },
  { to: "/app/rules/new", label: "규칙 만들기" },
  { to: "/app/workers", label: "직원" },
  { to: "/app/schedule", label: "근무표" },
  { to: "/app/payroll", label: "급여 계산" },
];

export default function AppShell() {
  const { user } = useAuthUser();
  return (
    <div className="flex flex-col min-h-screen bg-[#dad7cd]">
      <header className="sticky top-0 z-50 bg-green-700 text-white shadow-md">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold tracking-tight">급여 계산기 V2</span>
            {LOCAL_MODE && <span className="rounded bg-white/20 px-2 py-0.5 text-xs font-medium">로컬 모드</span>}
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm opacity-90">{user?.displayName ?? user?.email}</span>
            <Button variant="ghost" className="text-white hover:text-white hover:bg-green-600" onClick={() => logout().then(() => (window.location.href = "/"))}>
              로그아웃
            </Button>
          </div>
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="w-36 min-w-[9rem] bg-white shadow-sm flex flex-col">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                cn(
                  "px-3 py-4 text-sm leading-tight border-b border-gray-100 border-l-4",
                  isActive ? "bg-green-50 text-green-800 font-semibold border-l-green-700" : "text-gray-600 hover:bg-gray-50 border-l-transparent"
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </aside>
        <div className="w-px bg-gray-200" />
        <main className="flex-1 overflow-auto p-6">
          <Outlet />
        </main>
      </div>
      <Toaster richColors position="top-center" />
    </div>
  );
}
