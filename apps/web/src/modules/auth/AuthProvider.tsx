import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { authService } from "../../api/services/auth";

export type AuthStatus = "loading" | "signedIn" | "signedOut" | "error";

interface Auth {
  status: AuthStatus;
  retry(): void;
  /** Resolves false when signing out failed; the status then stays as it was. */
  signOut(): Promise<boolean>;
}

const AuthContext = createContext<Auth | null>(null);

async function fetchStatus(): Promise<AuthStatus> {
  try {
    return (await authService.me()) ? "signedIn" : "signedOut";
  } catch {
    return "error";
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void fetchStatus().then((next) => {
      if (current) setStatus(next);
    });
    return () => {
      current = false;
    };
  }, [attempt]);

  const retry = () => {
    setStatus("loading");
    setAttempt((value) => value + 1);
  };
  const signOut = async () => {
    try {
      await authService.logout();
    } catch {
      return false;
    }
    setStatus("signedOut");
    return true;
  };

  return <AuthContext value={{ status, retry, signOut }}>{children}</AuthContext>;
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth needs an AuthProvider");
  return auth;
}
