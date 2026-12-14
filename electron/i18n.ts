import { t } from '../src/shared/i18nCatalog';
import { fmtNum } from '../src/lib/roll';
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

export function normalizeMainLang(raw: unknown): Language {
  return raw === 'es' || raw === 'en' || raw === 'pt' || raw === 'it' || raw === 'de' || raw === 'fr' ? raw : 'es';
}

export function localeToLang(locale: string | undefined | null): Language {
  if (!locale) return 'es';
  const primary = locale.trim().toLowerCase().split(/[-_]/)[0];
  if (primary === 'es' || primary === 'en' || primary === 'pt' || primary === 'it' || primary === 'de' || primary === 'fr') {
    return primary;
  }
  return 'es';
}

export function getMainMessages(lang?: unknown): MainI18nMessages {
  const language = normalizeMainLang(lang);
  return {
    tray: {
      tooltip: 'Filoteca',
      open: t('common_open_filoteca', language),
      newRoll: t('common_new_spool', language),
      shopping: t('common_shopping_list', language),
      quit: t('common_exit', language),
    },
    notifications: {
      gcodeDetected: {
        title: t('common_sliced_job_detected', language),
        body: (name, grams) => t('common_g_ready_in_tray', language, { v1: name, v2: fmtNum(grams, 1, language) }),
      },
    },
    dialogs: {
      backupCreateTitle: t('common_save_backup', language),
      backupRestoreTitle: t('common_restore_backup', language),
      backupFilterName: t('nativeBackup', language),
      fileTooLargeError: t('common_file_is_too_large_max_25_mb', language),
      slicerFilesFilter: t('common_slicer_files_gcode_3mf_metadata', language),
      allFilesFilter: t('common_all_files', language),
      dbOpenErrorTitle: 'Filoteca',
      dbOpenErrorBody: (reason) => t('openDbError', language, { reason }),
      unauthorizedOriginError: t('nativeUnauthorizedOrigin', language),
      chooseSlicerMcpTitle: t('nativeChooseSlicer', language),
      chooseStlTitle: t('nativeChooseStl', language),
      changePathInToolError: t('nativeChangeToolPath', language),
      slicingBusyRestoreError: t('nativeSlicingBusyRestore', language),
    },
  };
}

export const MAIN_MESSAGES = {
  get es() { return getMainMessages('es'); },
  get en() { return getMainMessages('en'); },
  get pt() { return getMainMessages('pt'); },
  get it() { return getMainMessages('it'); },
  get de() { return getMainMessages('de'); },
  get fr() { return getMainMessages('fr'); },
};
