import { create } from "zustand";
export type Session = {
  token: string;
  user: { id: string; name: string; email: string };
};
export const useSession = create<{
  session?: Session;
  restoring: boolean;
  unavailable: boolean;
}>(() => ({ restoring: true, unavailable: false }));
