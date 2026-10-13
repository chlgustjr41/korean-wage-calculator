import * as React from "react";
import { signOut } from "firebase/auth";
import { useAuthState } from "react-firebase-hooks/auth";
import { auth } from "../../database/authentication/firebaseAuthentifcation";
import { Button } from "../ui/button";

export const AppHeaderV2: React.FC = () => {
  const [user, loading] = useAuthState(auth);

  return (
    <header className="sticky top-0 z-50 bg-green-700 text-white shadow-md">
      <div className="flex items-center justify-between px-4 h-14">
        <span className="text-lg font-semibold tracking-tight">급여 계산기</span>
        {!loading && !user && (
          <Button
            variant="ghost"
            className="text-white hover:text-white hover:bg-green-600"
            onClick={() => { window.location.href = "/"; }}
          >
            Login
          </Button>
        )}
        {!loading && user && (
          <Button
            variant="ghost"
            className="text-white hover:text-white hover:bg-green-600"
            onClick={() => { signOut(auth).then(() => { window.location.href = "/"; }); }}
          >
            로그아웃
          </Button>
        )}
      </div>
    </header>
  );
};
