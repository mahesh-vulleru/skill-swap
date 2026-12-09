import React, { createContext, useCallback, useContext, useState } from 'react';

interface CommandPaletteContextType {
  isOpen: boolean;
  query: string;
  openPalette: (initialQuery?: string) => void;
  closePalette: () => void;
  togglePalette: () => void;
  setQuery: (value: string) => void;
}

const CommandPaletteContext = createContext<CommandPaletteContextType>({
  isOpen: false,
  query: '',
  openPalette: () => {},
  closePalette: () => {},
  togglePalette: () => {},
  setQuery: () => {},
});

export const CommandPaletteProvider: React.FC<{
  children: React.ReactNode;
  defaultOpen?: boolean;
}> = ({ children, defaultOpen = false }) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');

  const openPalette = useCallback((initialQuery?: string) => {
    if (typeof initialQuery === 'string') {
      setQuery(initialQuery);
    }
    setIsOpen(true);
  }, []);

  const closePalette = useCallback(() => {
    setIsOpen(false);
  }, []);

  const togglePalette = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  return (
    <CommandPaletteContext.Provider
      value={{
        isOpen,
        query,
        openPalette,
        closePalette,
        togglePalette,
        setQuery,
      }}
    >
      {children}
    </CommandPaletteContext.Provider>
  );
};

export const useCommandPalette = () => useContext(CommandPaletteContext);
