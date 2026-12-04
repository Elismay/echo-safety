import {
  hasSeenInitialSplash as adapterHasSeenInitialSplash,
  markInitialSplashSeen as adapterMarkInitialSplashSeen,
} from '../data/adapters/appStartupAdapter';

export const hasSeenInitialSplash = () => adapterHasSeenInitialSplash();

export const markInitialSplashSeen = () => adapterMarkInitialSplashSeen();
