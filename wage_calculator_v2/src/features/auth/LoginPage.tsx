import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { LOCAL_MODE, signInWithGoogle } from "@/data/firebase";
import { useAuthUser } from "@/data/hooks";
import { useEffect } from "react";

export default function LoginPage() {
  const { user, loading } = useAuthUser();
  const navigate = useNavigate();

  useEffect(() => {
    if (!LOCAL_MODE && !loading && user) navigate("/app/settings", { replace: true });
  }, [loading, user, navigate]);

  const signIn = async () => {
    try {
      await signInWithGoogle();
      navigate("/app/settings", { replace: true });
    } catch (e) {
      toast.error(`로그인에 실패했습니다: ${(e as Error).message}`);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-[#dad7cd]">
      <h1 className="text-3xl font-semibold">급여 계산기 V2</h1>
      {!LOCAL_MODE && <p className="text-muted-foreground">Google 계정으로 로그인해 설정과 근무표를 저장합니다.</p>}
      {LOCAL_MODE ? (
        <>
          <Button size="lg" onClick={() => navigate("/app/settings")}>로컬 모드로 시작</Button>
          <p className="text-sm text-muted-foreground">데이터는 이 브라우저에만 저장됩니다.</p>
        </>
      ) : (
        <Button size="lg" onClick={signIn} disabled={loading}>Google로 로그인</Button>
      )}
    </div>
  );
}
