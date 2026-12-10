import { create } from "zustand";

export interface ToastNotice {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "warning" | "error";
}

interface BriefStoreState {
  activeProjectId: string | null;
  selectedRequirementId: string | null;
  chatOpen: boolean;
  darkMode: boolean;
  mobileNavOpen: boolean;
  toasts: ToastNotice[];
  setActiveProjectId: (id: string | null) => void;
  setSelectedRequirementId: (id: string | null) => void;
  setChatOpen: (open: boolean) => void;
  toggleDarkMode: () => void;
  setDarkMode: (dark: boolean) => void;
  setMobileNavOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastNotice, "id">) => void;
  dismissToast: (id: string) => void;
}

export const useBriefStore = create<BriefStoreState>((set) => ({
  activeProjectId: null,
  selectedRequirementId: null,
  chatOpen: false,
  darkMode: false,
  mobileNavOpen: false,
  toasts: [],
  setActiveProjectId: (id) => set({ activeProjectId: id }),
  setSelectedRequirementId: (id) => set({ selectedRequirementId: id }),
  setChatOpen: (open) => set({ chatOpen: open }),
  toggleDarkMode: () =>
    set((state) => {
      const next = !state.darkMode;
      if (typeof document !== "undefined") {
        document.documentElement.classList.toggle("dark", next);
      }
      if (typeof window !== "undefined") {
        window.localStorage.setItem("briefready_theme", next ? "dark" : "light");
      }
      return { darkMode: next };
    }),
  setDarkMode: (dark) => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", dark);
    }
    if (typeof window !== "undefined") {
      window.localStorage.setItem("briefready_theme", dark ? "dark" : "light");
    }
    set({ darkMode: dark });
  },
  setMobileNavOpen: (open) => set({ mobileNavOpen: open }),
  pushToast: (toast) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
