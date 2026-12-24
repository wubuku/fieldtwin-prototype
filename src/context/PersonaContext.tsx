import * as React from 'react';
import {
  PERSONAS,
  type PersonaDef,
  type PersonaId,
  getPersonaById,
} from '@/data/personas';

interface PersonaContextValue {
  readonly persona: PersonaDef;
  readonly personaId: PersonaId;
  readonly setPersonaId: (id: PersonaId) => void;
}

const PersonaContext = React.createContext<PersonaContextValue | null>(null);

const STORAGE_KEY = 'fieldtwin_active_persona';

export const PersonaProvider: React.FC<{
  readonly children: React.ReactNode;
}> = ({ children }) => {
  const [personaId, setPersonaIdState] = React.useState<PersonaId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY) as PersonaId | null;
      if (saved && PERSONAS.some((p) => p.id === saved)) {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'p1';
  });

  const setPersonaId = React.useCallback((id: PersonaId) => {
    setPersonaIdState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
    } catch {
      // ignore storage errors
    }
  }, []);

  const persona = React.useMemo(() => getPersonaById(personaId), [personaId]);

  const value = React.useMemo(
    () => ({ persona, personaId, setPersonaId }),
    [persona, personaId, setPersonaId],
  );

  return (
    <PersonaContext.Provider value={value}>{children}</PersonaContext.Provider>
  );
};

export const usePersona = (): PersonaContextValue => {
  const ctx = React.useContext(PersonaContext);
  if (!ctx) {
    throw new Error('usePersona must be used inside PersonaProvider');
  }
  return ctx;
};
