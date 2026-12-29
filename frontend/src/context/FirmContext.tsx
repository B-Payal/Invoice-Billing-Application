import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchBusinesses } from "../api/businesses";
import type { Business } from "../types";
import { useAuth } from "./AuthContext";

const ACTIVE_FIRM_KEY = "billing_active_firm_id";

interface FirmContextValue {
  businesses: Business[];
  activeFirmId: string;
  activeFirm: Business | null;
  loadingFirms: boolean;
  setActiveFirmId: (id: string) => void;
  refreshBusinesses: () => Promise<void>;
}

const FirmContext = createContext<FirmContextValue | undefined>(undefined);

export function FirmProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [activeFirmId, setActiveFirmIdState] = useState<string>("");
  const [loadingFirms, setLoadingFirms] = useState<boolean>(false);

  const setActiveFirmId = useCallback((id: string) => {
    setActiveFirmIdState(id);
    if (id) {
      localStorage.setItem(ACTIVE_FIRM_KEY, id);
    } else {
      localStorage.removeItem(ACTIVE_FIRM_KEY);
    }
  }, []);

  const refreshBusinesses = useCallback(async () => {
    if (!user) {
      setBusinesses([]);
      setActiveFirmIdState("");
      return;
    }

    setLoadingFirms(true);
    try {
      const list = await fetchBusinesses();
      setBusinesses(list);

      const stored = localStorage.getItem(ACTIVE_FIRM_KEY);
      if (stored && list.some((b) => b.id === stored)) {
        setActiveFirmIdState(stored);
      } else if (list.length > 0) {
        setActiveFirmIdState(list[0].id);
        localStorage.setItem(ACTIVE_FIRM_KEY, list[0].id);
      } else {
        setActiveFirmIdState("");
        localStorage.removeItem(ACTIVE_FIRM_KEY);
      }
    } finally {
      setLoadingFirms(false);
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setBusinesses([]);
      setActiveFirmIdState("");
      localStorage.removeItem(ACTIVE_FIRM_KEY);
      return;
    }
    void refreshBusinesses();
  }, [user, refreshBusinesses]);

  const activeFirm = useMemo(
    () => businesses.find((b) => b.id === activeFirmId) ?? null,
    [businesses, activeFirmId]
  );

  return (
    <FirmContext.Provider
      value={{
        businesses,
        activeFirmId,
        activeFirm,
        loadingFirms,
        setActiveFirmId,
        refreshBusinesses,
      }}
    >
      {children}
    </FirmContext.Provider>
  );
}

export function useFirm(): FirmContextValue {
  const ctx = useContext(FirmContext);
  if (!ctx) {
    throw new Error("useFirm must be used within a FirmProvider");
  }
  return ctx;
}
