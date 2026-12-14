import { createContext } from "react";
import type { Layer } from "@deck.gl/core";
export const LayerStackContext = createContext<{
  register: (
    id: string,
    layers: Layer[],
    onAfterRender?: () => void,
    onError?: (message: string) => void,
  ) => () => void;
} | null>(null);
export const LayerAssetContext = createContext<string | null>(null);
