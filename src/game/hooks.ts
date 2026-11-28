import { useSyncExternalStore } from "react";
import { gameStore } from "./store";

export function useGame() {
  useSyncExternalStore(gameStore.subscribe, () => gameStore.version);
  return gameStore.state;
}
