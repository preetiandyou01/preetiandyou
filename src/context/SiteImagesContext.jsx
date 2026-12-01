/* eslint-disable react/only-export-components -- useSiteImages/useSiteImage are the public hooks for this provider */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SITE_IMAGE_DEFAULTS } from '../lib/siteImages';
import { read } from '../lib/storage';

const SiteImagesContext = createContext(null);
const STORAGE_KEY = 'preetiandyou.siteImages';
const FALLBACK_FAVICON = '/images/favicon.svg';

function persist(overrides) {
  if (Object.keys(overrides).length) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  } else {
    localStorage.removeItem(STORAGE_KEY);
  }
}

export function SiteImagesProvider({ children }) {
  const [overrides, setOverrides] = useState(() => read(STORAGE_KEY, {}));
  const [storageError, setStorageError] = useState('');

  const images = useMemo(() => ({ ...SITE_IMAGE_DEFAULTS, ...overrides }), [overrides]);

  const commit = useCallback((next) => {
    try {
      persist(next);
      setStorageError('');
    } catch {
      // Still show the change in this tab; only persistence failed.
      setStorageError('This image could not be saved — browser storage is full. Use an image URL or a smaller file.');
    }
    setOverrides(next);
  }, []);

  const setImage = useCallback(
    (key, value) => {
      setOverrides((prev) => {
        const next = { ...prev };
        if (!value || value === SITE_IMAGE_DEFAULTS[key]) delete next[key];
        else next[key] = value;
        try {
          persist(next);
          setStorageError('');
        } catch {
          setStorageError('This image could not be saved — browser storage is full. Use an image URL or a smaller file.');
        }
        return next;
      });
    },
    []
  );

  const resetImage = useCallback((key) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[key];
      try {
        persist(next);
        setStorageError('');
      } catch {
        setStorageError('Could not update browser storage.');
      }
      return next;
    });
  }, []);

  const resetAll = useCallback(() => {
    commit({});
  }, [commit]);

  const importOverrides = useCallback(
    (incoming) => {
      const next = {};
      Object.entries(incoming || {}).forEach(([key, value]) => {
        if (typeof value === 'string' && value && value !== SITE_IMAGE_DEFAULTS[key]) {
          next[key] = value;
        }
      });
      commit(next);
      return Object.keys(next).length;
    },
    [commit]
  );

  // Keep the browser tab icon in sync with the admin setting.
  useEffect(() => {
    let link = document.querySelector("link[rel~='icon']");
    if (!link) {
      link = document.createElement('link');
      link.rel = 'icon';
      document.head.appendChild(link);
    }
    link.href = images['brand.favicon'] || FALLBACK_FAVICON;
  }, [images]);

  const value = useMemo(
    () => ({
      images,
      overrides,
      setImage,
      resetImage,
      resetAll,
      importOverrides,
      storageError,
      clearStorageError: () => setStorageError(''),
    }),
    [images, overrides, setImage, resetImage, resetAll, importOverrides, storageError]
  );

  return <SiteImagesContext.Provider value={value}>{children}</SiteImagesContext.Provider>;
}

export function useSiteImages() {
  const context = useContext(SiteImagesContext);
  if (!context) throw new Error('useSiteImages must be used inside SiteImagesProvider');
  return context;
}

export function useSiteImage(key) {
  const { images } = useSiteImages();
  return (key && images[key]) || '';
}
