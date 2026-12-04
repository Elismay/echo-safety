const FIRST_SPLASH_KEY = 'echo-safety-initial-splash-seen';

const getStorage = () => {
  try {
    return globalThis.localStorage ?? null;
  } catch (error) {
    console.error('Could not access the initial splash preference.', error);
    return null;
  }
};

export const hasSeenInitialSplash = () => {
  const storage = getStorage();
  if (!storage) return false;

  try {
    return storage.getItem(FIRST_SPLASH_KEY) === 'true';
  } catch (error) {
    console.error('Could not read the initial splash preference.', error);
    return false;
  }
};

export const markInitialSplashSeen = () => {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(FIRST_SPLASH_KEY, 'true');
  } catch (error) {
    console.error('Could not save the initial splash preference.', error);
  }
};
