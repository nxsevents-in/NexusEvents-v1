import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Loader } from "@/components/ui/loader";
import { Button } from "@/components/ui/button";
import { completeSpotifyConnect } from "@/utils/spotify";

// Where Spotify redirects after the user approves/denies. Exchanges the code
// (server-side) and returns the user to onboarding. Exempt from the onboarding
// gate so a not-yet-onboarded user isn't bounced mid-OAuth.
const SpotifyCallback = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return; // guard React 18 double-invoke
    ran.current = true;

    const code = params.get("code");
    const state = params.get("state") ?? "";
    const denied = params.get("error");

    const finish = async () => {
      if (denied) {
        setError("Spotify connection was cancelled.");
        return;
      }
      if (!code) {
        setError("Missing authorization code from Spotify.");
        return;
      }
      const res = await completeSpotifyConnect(code, state);
      if (!res.ok) {
        setError(res.error || "Couldn't connect Spotify.");
        return;
      }
      navigate("/onboarding", { replace: true });
    };

    finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="dark min-h-screen w-full ambient-bg flex items-center justify-center px-6">
      {error ? (
        <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-white/[0.02] p-8 text-center">
          <h2 className="mb-2 text-lg font-semibold text-white">Spotify not connected</h2>
          <p className="mb-6 text-sm text-[var(--color-ash-gray)]">{error}</p>
          <Button
            variant="liquidGlass"
            onClick={() => navigate("/onboarding", { replace: true })}
            className="h-11 w-full"
          >
            Back to setup
          </Button>
        </div>
      ) : (
        <div className="text-center">
          <Loader size="lg" className="mx-auto mb-4 text-white" />
          <p className="text-sm text-[var(--color-ash-gray)]">Connecting your Spotify…</p>
        </div>
      )}
    </div>
  );
};

export default SpotifyCallback;
