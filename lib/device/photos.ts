import { clearPhotosExcept } from "@/lib/photo-store";
import { heldBack } from "./grade";
import { device } from "./store";

/** Clear stored answer photos, except those of device papers with answers still waiting to be marked. */
export const clearPhotosKeepingHeldBack = () =>
  clearPhotosExcept(device.sessions().filter((x) => x.result && heldBack(x).length).map((x) => x.id));
