"use client";
import { useSyncExternalStore } from "react";

const noop = () => () => {};
/** false no HTML gerado no build, true no navegador: evita diferença de hidratação em horários. */
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
