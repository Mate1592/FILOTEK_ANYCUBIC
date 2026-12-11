import type { Language } from '../src/shared/types';

export interface MainI18nMessages {
  tray: {
    tooltip: string;
    open: string;
    newRoll: string;
    shopping: string;
    quit: string;
  };
  notifications: {
    gcodeDetected: {
      title: string;
      body: (jobName: string, totalGrams: number) => string;
    };
  };
  dialogs: {
    backupCreateTitle: string;
    backupRestoreTitle: string;
    backupFilterName: string;
    fileTooLargeError: string;
    slicerFilesFilter: string;
    allFilesFilter: string;
    dbOpenErrorTitle: string;
    dbOpenErrorBody: (detail: string) => string;
    unauthorizedOriginError: string;
    chooseSlicerMcpTitle: string;
    chooseStlTitle: string;
    changePathInToolError: string;
    slicingBusyRestoreError: string;
  };
}

export const MAIN_MESSAGES: Record<Language, MainI18nMessages> = {
  es: {
    tray: {
      tooltip: 'Filoteca',
      open: 'Abrir Filoteca',
      newRoll: 'Nuevo rollo…',
      shopping: 'Lista de compras',
      quit: 'Salir',
    },
    notifications: {
      gcodeDetected: {
        title: 'Laminado detectado',
        body: (jobName, totalGrams) => `${jobName} (${totalGrams} g) listo en Bandeja.`,
      },
    },
    dialogs: {
      backupCreateTitle: 'Guardar copia de seguridad',
      backupRestoreTitle: 'Restaurar copia de seguridad',
      backupFilterName: 'Backup de Filoteca',
      fileTooLargeError: 'El archivo es demasiado grande (máx. 25 MB).',
      slicerFilesFilter: 'Archivos de laminador (.gcode, .3mf, .metadata)',
      allFilesFilter: 'Todos los archivos',
      dbOpenErrorTitle: 'Filoteca',
      dbOpenErrorBody: (detail) => `No se pudo abrir la base de datos:\n${detail}`,
      unauthorizedOriginError: 'Origen de solicitud no autorizado.',
      chooseSlicerMcpTitle: 'Seleccionar Anycubic Slicer MCP',
      chooseStlTitle: 'Seleccionar modelo STL',
      changePathInToolError: 'Cambia la ruta desde la herramienta correspondiente.',
      slicingBusyRestoreError: 'Cancela el laminado activo o espera a que termine antes de restaurar.',
    },
  },
  en: {
    tray: {
      tooltip: 'Filoteca',
      open: 'Open Filoteca',
      newRoll: 'New spool…',
      shopping: 'Shopping list',
      quit: 'Quit',
    },
    notifications: {
      gcodeDetected: {
        title: 'Sliced job detected',
        body: (jobName, totalGrams) => `${jobName} (${totalGrams} g) ready in Slicer Tray.`,
      },
    },
    dialogs: {
      backupCreateTitle: 'Save backup',
      backupRestoreTitle: 'Restore backup',
      backupFilterName: 'Filoteca Backup',
      fileTooLargeError: 'The file is too large (max. 25 MB).',
      slicerFilesFilter: 'Slicer files (.gcode, .3mf, .metadata)',
      allFilesFilter: 'All files',
      dbOpenErrorTitle: 'Filoteca',
      dbOpenErrorBody: (detail) => `Could not open the database:\n${detail}`,
      unauthorizedOriginError: 'Unauthorized request origin.',
      chooseSlicerMcpTitle: 'Select Anycubic Slicer MCP',
      chooseStlTitle: 'Select STL model',
      changePathInToolError: 'Change this path from its corresponding tool.',
      slicingBusyRestoreError: 'Cancel the active slicing job or wait for it to finish before restoring.',
    },
  },
  pt: {
    tray: {
      tooltip: 'Filoteca',
      open: 'Abrir Filoteca',
      newRoll: 'Novo carretel…',
      shopping: 'Lista de compras',
      quit: 'Sair',
    },
    notifications: {
      gcodeDetected: {
        title: 'Fatiamento detectado',
        body: (jobName, totalGrams) => `${jobName} (${totalGrams} g) pronto na Bandeja.`,
      },
    },
    dialogs: {
      backupCreateTitle: 'Salvar backup',
      backupRestoreTitle: 'Restaurar backup',
      backupFilterName: 'Backup do Filoteca',
      fileTooLargeError: 'O arquivo é muito grande (máx. 25 MB).',
      slicerFilesFilter: 'Arquivos de fatiador (.gcode, .3mf, .metadata)',
      allFilesFilter: 'Todos os arquivos',
      dbOpenErrorTitle: 'Filoteca',
      dbOpenErrorBody: (detail) => `Não foi possível abrir o banco de dados:\n${detail}`,
      unauthorizedOriginError: 'Origem da solicitação não autorizada.',
      chooseSlicerMcpTitle: 'Selecionar Anycubic Slicer MCP',
      chooseStlTitle: 'Selecionar modelo STL',
      changePathInToolError: 'Altere este caminho na ferramenta correspondente.',
      slicingBusyRestoreError: 'Cancele o fatiamento ativo ou aguarde a conclusão antes de restaurar.',
    },
  },
  it: {
    tray: {
      tooltip: 'Filoteca',
      open: 'Apri Filoteca',
      newRoll: 'Nuova bobina…',
      shopping: 'Lista acquisti',
      quit: 'Esci',
    },
    notifications: {
      gcodeDetected: {
        title: 'Slicing rilevato',
        body: (jobName, totalGrams) => `${jobName} (${totalGrams} g) pronto nella Coda Slicer.`,
      },
    },
    dialogs: {
      backupCreateTitle: 'Salva backup',
      backupRestoreTitle: 'Ripristina backup',
      backupFilterName: 'Backup di Filoteca',
      fileTooLargeError: 'Il file è troppo grande (max 25 MB).',
      slicerFilesFilter: 'File dello slicer (.gcode, .3mf, .metadata)',
      allFilesFilter: 'Tutti i file',
      dbOpenErrorTitle: 'Filoteca',
      dbOpenErrorBody: (detail) => `Impossibile aprire il database:\n${detail}`,
      unauthorizedOriginError: 'Origine della richiesta non autorizzata.',
      chooseSlicerMcpTitle: 'Seleziona Anycubic Slicer MCP',
      chooseStlTitle: 'Seleziona modello STL',
      changePathInToolError: 'Modifica questo percorso dallo strumento corrispondente.',
      slicingBusyRestoreError: 'Annulla lo slicing attivo o attendi il completamento prima di ripristinare.',
    },
  },
};

export function normalizeMainLang(raw: unknown): Language {
  return raw === 'es' || raw === 'en' || raw === 'pt' || raw === 'it' ? raw : 'es';
}

export function localeToLang(locale: string | undefined | null): Language {
  if (!locale) return 'es';
  const primary = locale.trim().toLowerCase().split(/[-_]/)[0];
  if (primary === 'es' || primary === 'en' || primary === 'pt' || primary === 'it') {
    return primary;
  }
  return 'es';
}

export function getMainMessages(lang?: unknown): MainI18nMessages {
  return MAIN_MESSAGES[normalizeMainLang(lang)];
}
