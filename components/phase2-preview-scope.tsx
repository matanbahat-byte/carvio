'use client';
import { createContext, useContext, type ReactNode } from 'react';
const Phase2RadarPreview = createContext(false);
export function Phase2PreviewScope({radar,children}:{radar:boolean;children:ReactNode}){
  return <Phase2RadarPreview.Provider value={radar}>{children}</Phase2RadarPreview.Provider>;
}
export const usePhase2RadarPreview = () => useContext(Phase2RadarPreview);
