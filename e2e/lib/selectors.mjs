export function normalizeNbsp(s) {
  return String(s ?? '').replace(/\u00a0/g, ' ').trim();
}

export function fieldByLabel(
  root,
  labelRegex,
  controlSelector = 'input, select, textarea',
  ancestorDepth = 1,
) {
  return root
    .locator('label', { hasText: labelRegex })
    .locator(`xpath=ancestor::div[${ancestorDepth}]`)
    .locator(controlSelector)
    .first();
}

const SPOOL_CARD_SEL =
  '[role="button"][aria-label^="Bobina "], [role="button"][aria-label^="Carretel "], [role="button"][aria-label*=" spool, "]';

export const SEL = {
  TitleBar: {
    header: (page) => page.locator('header').first(),
    navTab: (page, key) => {
      const patterns = {
        shelf: /(Estantería|Shelf|Estante|Scaffale)/i,
        stats: /(Estadísticas|Statistics|Estatísticas|Statistiche)/i,
        replenish: /(Reabastecimiento|Restock|Reabastecimento|Rifornimento)/i,
        shopping: /(Compras|Shopping|Acquisti)/i,
        inbox: /(Bandeja|Slicer Tray|Coda Slicer)/i,
        tools: /(Herramientas|Tools|Ferramentas|Strumenti)/i,
        settings: /(Ajustes|Settings|Configurações|Impostazioni)/i,
      };
      const rx = patterns[key];
      if (!rx) throw new Error(`Unknown TitleBar navTab key: ${key}`);
      return page
        .locator(`[data-testid="tab-${key}"]`)
        .or(page.locator('header nav button').filter({ hasText: rx }));
    },
    inboxBadge: (page) => SEL.TitleBar.navTab(page, 'inbox').locator('span').nth(1),
    searchInput: (page) =>
      page
        .locator('header input[type="text"]')
        .or(page.getByPlaceholder(/(Buscar bobina|Search spool|Buscar carretel|Cerca bobina)/i)),
    newRollBtn: (page) => page.locator('header button[title*="Ctrl+N"]'),
  },

  OnboardingModal: {
    modal: (page) =>
      page.locator('div.fixed.inset-0.z-50').filter({ hasText: /Filoteca · \d \/ 5/ }),
    stepCounter: (page) =>
      SEL.OnboardingModal.modal(page).locator('span', { hasText: /Filoteca · \d \/ 5/ }),
    skipBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', { name: /^(Omitir|Skip|Pular|Salta)$/i }),
    langBtn: (page, lang) => {
      const rx = {
        es: /Español/i,
        en: /English/i,
        pt: /Portugu[eê]s/i,
        it: /Italiano/i,
      }[lang];
      if (!rx) throw new Error(`Unknown language: ${lang}`);
      return SEL.OnboardingModal.modal(page).getByRole('button', { name: rx });
    },
    currencyBtn: (page, code) =>
      SEL.OnboardingModal.modal(page).getByRole('button', {
        name: new RegExp(`\\b${code}\\b`, 'i'),
      }),
    themeBtn: (page, theme) => {
      const rx = {
        dark: /(Modo Oscuro|Dark Mode|Modo Escuro|Modalit[àa] Scura)/i,
        light: /(Modo Claro|Light Mode|Modo Claro|Modalit[àa] Chiara)/i,
        system: /(Sistema|System)/i,
      }[theme];
      if (!rx) throw new Error(`Unknown theme: ${theme}`);
      return SEL.OnboardingModal.modal(page).getByRole('button', { name: rx });
    },
    donateWompiBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', { name: /Wompi/i }),
    donatePayPalBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', { name: /PayPal/i }),
    developerCredit: (page) =>
      SEL.OnboardingModal.modal(page).getByText(/TermuxX solutions/i),
    backBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', { name: /(Atrás|Back|Voltar|Indietro)/i }),
    nextBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', {
        name: /(Siguiente|Next|Avan[cç]ar|Avanti)/i,
      }),
    finishBtn: (page) =>
      SEL.OnboardingModal.modal(page).getByRole('button', {
        name: /(¡Comenzar en el taller!|Get Started!|Come[cç]ar na oficina!|Inizia in laboratorio!)/i,
      }),
  },

  ShelfView: {
    lowStockToggle: (page) =>
      page.getByRole('button', { name: /(Bajo stock|Low stock|Estoque baixo|Scorta bassa)/i }),
    filtersToggle: (page) =>
      page.getByRole('button', { name: /(Filtros|Filters|Filtri)/i }),
    resetFiltersBtn: (page) =>
      page.getByRole('button', { name: /(Restablecer|Reset|Redefinir|Reimposta)/i }),
    resultsCount: (page) =>
      page.locator('span', {
        hasText: /\d+ (de|of|di) \d+ (rollos?|spools?|carret(?:el|[eé]is)|bobin[ae])/i,
      }),
    sortBtn: (page, key) => {
      const rx = {
        remaining: /^(Restante|Remaining|Rimanente)/i,
        name: /^(Nombre|Name|Nome)/i,
        price: /^(Precio|Price|Pre[cç]o|Prezzo)/i,
        date: /^(Fecha|Date|Data)/i,
      }[key];
      if (!rx) throw new Error(`Unknown sortBtn key: ${key}`);
      return page.getByRole('button', { name: rx });
    },
    materialPill: (page, mat) =>
      page
        .locator('span', { hasText: /^Materiale?:$/i })
        .locator('xpath=..')
        .getByRole(
          'button',
          mat === 'Otro' ? { name: /^(Otro|Other|Outro|Altro)$/i } : { name: mat, exact: true },
        ),
    brandPill: (page, brand) =>
      page
        .locator('span', { hasText: /^(Marca|Brand):$/i })
        .locator('xpath=..')
        .getByRole('button', { name: brand, exact: true }),
    emptyAddBtn: (page) =>
      page.getByRole('button', {
        name: /\+ (Añadir mi primer rollo|Add my first spool|Adicionar meu primeiro carretel|Aggiungi la mia prima bobina|Add)/i,
      }),
    emptyLoadSeedBtn: (page) =>
      page.getByRole('button', {
        name: /(Cargar 15 rollos de ejemplo|Load 15 sample spools|Carregar 15 carret[eé]is de exemplo|Carica 15 bobine di esempio|Load)/i,
      }),
  },

  SpoolCard: {
    allCards: (page) => page.locator(SPOOL_CARD_SEL),
    cardByName: (page, colorOrText) =>
      page.locator(SPOOL_CARD_SEL).filter({ hasText: colorOrText }),
    cardPrice: (card) => card.locator('div.font-mono.text-\\[11px\\].font-medium.text-text'),
    cardQuickMenuBtn: (card) =>
      card.getByRole('button', {
        name: /(Opciones rápidas|Quick options|Opções rápidas|Opzioni rapide)/i,
      }),
    portalMenu: (page) =>
      page
        .locator('body > div:not(#root).rounded-xl')
        .filter({
          has: page.getByRole('button', {
            name: /^(Duplicar rollo|Duplicate|Duplicar carretel|Duplica bobina)/i,
          }),
        }),
    portalMenuItem: (page, action) => {
      const rx = {
        edit: /^(Editar|Edit|Modifica)$/i,
        duplicate: /^(Duplicar rollo|Duplicate|Duplicar carretel|Duplica bobina)/i,
        markEmpty: /^(Marcar agotado|Mark as empty|Mark empty|Marcar como esgotado|Segna esaurito)/i,
        delete: /^(Eliminar|Delete|Excluir|Elimina)$/i,
      }[action];
      if (!rx) throw new Error(`Unknown portalMenuItem action: ${action}`);
      return SEL.SpoolCard.portalMenu(page).getByRole('button', { name: rx });
    },
    cardQuickUseBtn: (card, amount) =>
      card.getByRole('button', {
        name: amount === 'Otro' ? /(Otro|Other|Outro|Altro)/i : amount,
        exact: amount !== 'Otro',
      }),
    cardBackupBadge: (card) =>
      card
        .locator(
          'span[title*="respaldado"], span[title*="backed up"], span[title*="garantido"], span[title*="coperta"]',
        )
        .or(card.getByText(/(Respaldado|Backed up|Com reserva|Con scorta)/i)),
    cardCriticalBadge: (card) =>
      card.locator(
        'span[title*="Stock crítico"], span[title*="Critical stock"], span[title*="Estoque crítico"], span[title*="Scorta critica"]',
      ),
    cardLowBadge: (card) =>
      card.locator(
        'span[title*="Stock bajo"], span[title*="Low stock"], span[title*="Estoque baixo"], span[title*="Scorta bassa"]',
      ),
  },

  RollEditorModal: {
    form: (page) =>
      page.locator('form').filter({
        has: page.getByRole('button', {
          name: /(Crear rollo|Guardar cambios|Guardar recompra|Create|Save|Criar carretel|Salvar|Crea bobina|Salva)/i,
        }),
      }),
    brandInput: (f) => f.getByPlaceholder(/Bambu Lab, Prusament/i),
    brandPill: (f, b) => f.getByRole('button', { name: b, exact: true }),
    materialSelect: (f) => fieldByLabel(f, /^Materiale?$/i, 'select', 1),
    colorNameInput: (f) => f.getByPlaceholder(/Galaxy Black/i),
    finishSelect: (f) =>
      fieldByLabel(
        f,
        /Acabado del material|Material finish|Finish|Acabamento do material|Finitura materiale/i,
        'select',
        1,
      ),
    colorHexInput: (f) => f.getByPlaceholder('#RRGGBB'),
    diameterBtn: (f, mm) => f.getByRole('button', { name: mm, exact: true }),
    initialWeightInput: (f) =>
      fieldByLabel(
        f,
        /Peso inicial neto|Initial (?:net )?weight|Peso l[ií]quido inicial|Peso netto iniziale/i,
        'input[type="number"]',
        1,
      ),
    remainingWeightInput: (f) =>
      fieldByLabel(f, /Peso restante|Remaining weight|Peso rimanente/i, 'input[type="number"]', 2),
    fullWeightBtn: (f) => f.getByRole('button', { name: /^(Lleno|Full|Cheio|Pieno)$/i }),
    priceInput: (f) => f.getByPlaceholder(/89900/i),
    purchaseDateInput: (f) => f.locator('input[type="date"]'),
    locationInput: (f) => f.getByPlaceholder(/(Estante A|Shelf A|Scaffale A)/i),
    storeInput: (f) => f.getByPlaceholder(/Amazon,/i),
    productUrlInput: (f) => f.getByPlaceholder('https://tienda.com/producto'),
    shippingInput: (f) => fieldByLabel(f, /^(Envío|Shipping|Frete|Spedizione)/i, 'input', 1),
    taxInput: (f) => fieldByLabel(f, /^(Impuestos|Tax|Impostos|Tasse)/i, 'input', 1),
    deliveryDaysInput: (f) =>
      fieldByLabel(
        f,
        /Tiempo entrega|Delivery (?:time|days)|Prazo entrega|Consegna/i,
        'input[type="number"]',
        1,
      ),
    statusBtn: (f, label) => f.getByRole('button', { name: new RegExp(`^(${label})$`, 'i') }),
    notesTextarea: (f) => f.locator('textarea'),
    cancelBtn: (f) => f.getByRole('button', { name: /^(Cancelar|Cancel|Annulla)$/i }),
    submitBtn: (f) => f.locator('button[type="submit"]'),
  },

  RollDetailModal: {
    modal: (page) =>
      page
        .locator('div.fixed.inset-0.z-50')
        .filter({
          hasText: /(Historial de impresiones|Print history|Histórico de impressões|Cronologia stampe)/i,
        }),
    editBtn: (d) =>
      d.locator(
        'button[title="Editar datos del rollo"], button[title="Edit spool details"], button[title="Editar dados do carretel"], button[title="Modifica dati bobina"]',
      ),
    duplicateBtn: (d) =>
      d.locator(
        'button[title="Duplicar para recompra"], button[title="Duplicate for reorder"], button[title="Duplica per riacquisto"]',
      ),
    deleteBtn: (d) =>
      d.locator(
        'button[title="Eliminar rollo"], button[title="Delete spool"], button[title="Excluir carretel"], button[title="Elimina bobina"]',
      ),
    closeBtn: (d) =>
      d.locator(
        'button[title="Cerrar (Esc)"], button[title="Close (Esc)"], button[title="Fechar (Esc)"], button[title="Chiudi (Esc)"]',
      ),
    logPrintBtn: (d) =>
      d.getByRole('button', {
        name: /(Registrar impresión \(descontar gramos\)|Log print \(deduct grams\)|Registrar impressão \(descontar gramas\)|Registra stampa \(scala grammi\))/i,
      }),
    statusBtn: (d, statusLabel) =>
      d.getByRole('button', { name: new RegExp(`^${statusLabel}$`, 'i') }),
    changeLocationBtn: (d) =>
      d.getByRole('button', { name: /^(Cambiar|Change|Alterar|Cambia)$/i }),
    locationInput: (d) => d.getByPlaceholder(/(Estante A|Shelf A|Scaffale A)/i),
    saveLocationBtn: (d) => d.getByRole('button', { name: /^(Guardar|Save|Salvar|Salva)$/i }),
    undoUsageBtns: (d) =>
      d.locator(
        'button[title="Deshacer este consumo"], button[title="Undo this usage"], button[title="Desfazer este consumo"], button[title="Annulla questo consumo"]',
      ),
  },

  QuickUseModal: {
    modal: (page) =>
      page
        .locator('div.fixed.inset-0.z-50')
        .filter({
          hasText: /(Registrar consumo de filamento|Log filament usage|Registra consumo filamento)/i,
        }),
    gramsInput: (q) => q.locator('input[type="number"]'),
    presetBtn: (q, grams) => q.getByRole('button', { name: `${grams}g`, exact: true }),
    allBtn: (q) => q.getByRole('button', { name: /^(Todo|All|Tudo|Tutto) \(/i }),
    noteInput: (q) =>
      q.getByPlaceholder(/(Maceta hexagonal|Hex planter|Vaso hexagonal|Vaso esagonale)/i),
    cancelBtn: (q) => q.getByRole('button', { name: /^(Cancelar|Cancel|Annulla)$/i }),
    submitBtn: (q) => q.locator('button[type="submit"]'),
  },

  StatsView: {
    kpiCard: (page, titleRegex) =>
      page
        .locator('div.rounded-2xl')
        .filter({ has: page.locator('span', { hasText: titleRegex }) })
        .first(),
    kpiTotalRolls: (page) =>
      SEL.StatsView.kpiCard(
        page,
        /Bobinas en taller|Spools in workshop|Carret[eé]is na oficina|Bobine in laboratorio/i,
      ),
    kpiAvailableGrams: (page) =>
      SEL.StatsView.kpiCard(
        page,
        /Filamento disponible|Available filament|Filamento dispon[ií]vel|Filamento disponibile/i,
      ),
    kpiInventoryValue: (page) =>
      SEL.StatsView.kpiCard(
        page,
        /Valor del inventario|Inventory value|Valor do estoque|Valore inventario/i,
      ),
    kpiAvgCostPerGram: (page) =>
      SEL.StatsView.kpiCard(
        page,
        /Costo medio \/ gramo|Avg\.? cost \/ gram|Custo m[eé]dio \/ grama|Costo medio \/ grammo/i,
      ),
    kpiValueText: (card) => card.locator('div.text-xl.font-mono.font-bold'),
  },

  ReplenishmentView: {
    tab: (page, nameRegex) => page.getByRole('button', { name: nameRegex }),
    timesBtn: (card) =>
      card.locator(
        'button[title="Configurar entrega y margen de este producto"], button[title="Configure delivery & safety margin for this product"], button[title="Configurar entrega e margem deste produto"], button[title="Configura consegna e margine per questo prodotto"]',
      ),
    markOrderedBtn: (card) =>
      card.getByRole('button', {
        name: /(Marcar como pedido|Mark as ordered|Segna come ordinato)/i,
      }),
    addToListBtn: (card) =>
      card.getByRole('button', { name: /^(A lista|To list|À lista|In lista)$/i }),
    arrivedBtn: (card) =>
      card.getByRole('button', {
        name: /(¡Sí, ya llegó!|Yes, it arrived!|Sim, chegou!|Sì, arrivato!)/i,
      }),
    orderDialog: (page) =>
      page
        .locator('div.fixed.inset-0.z-50')
        .filter({ hasText: /(Marcar como pedido|Mark as ordered|Segna come ordinato)/i }),
    orderDaysInput: (d) => d.locator('input[type="number"]'),
    orderSaveBtn: (d) =>
      d.getByRole('button', {
        name: /(Guardar pedido|Save order|Salvar pedido|Salva ordine)/i,
      }),
    manualRateInput: (card) => card.getByPlaceholder('150'),
    manualRateSaveBtn: (card) =>
      card.getByRole('button', { name: /^(Guardar|Save|Salvar|Salva)$/i }),
  },

  ShoppingView: {
    pendingCount: (page) =>
      page.locator('span', {
        hasText: /^\d+ (pendientes?|bobinas?|spools?|carret(?:el|[eé]is)|bobin[ae])$/i,
      }),
    suggestionButtons: (page) =>
      page
        .locator('div.rounded-2xl')
        .filter({
          has: page.locator('h3', {
            hasText:
              /(Sugerencias automáticas por bajo stock|Automatic low-stock suggestions|Sugestões automáticas de estoque baixo|Suggerimenti automatici per scorte basse)/i,
          }),
        })
        .last()
        .getByRole('button'),
    customInput: (page) =>
      page.getByPlaceholder(
        /(PLA\+ (?:Blanco nieve|Snow White|Branco neve|Bianco neve)|¿Qué filamento necesitas comprar\?)/i,
      ),
    customMaterialSelect: (page) =>
      page
        .locator('form')
        .filter({
          has: page.getByPlaceholder(
            /(PLA\+ (?:Blanco nieve|Snow White|Branco neve|Bianco neve)|¿Qué filamento necesitas comprar\?)/i,
          ),
        })
        .locator('select'),
    customAddBtn: (page) =>
      page
        .locator('form')
        .filter({
          has: page.getByPlaceholder(
            /(PLA\+ (?:Blanco nieve|Snow White|Branco neve|Bianco neve)|¿Qué filamento necesitas comprar\?)/i,
          ),
        })
        .getByRole('button', {
          name: /^(Añadir a la lista|Add to list|Adicionar à lista|Aggiungi alla lista|Añadir|Add|Adicionar)$/i,
        }),
    rowByText: (page, label) =>
      page.locator('div.rounded-2xl.border.justify-between').filter({ hasText: label }).first(),
    rowToggleDoneBtn: (row) => row.locator('button').first(),
    rowReceiveBtn: (row) =>
      row.locator(
        'button[title*="bobina sellada"], button[title*="sealed spool"], button[title*="carretel lacrado"], button[title*="bobina sigillata"]',
      ),
    rowDeleteBtn: (row) => row.locator('button').last(),
  },

  InboxView: {
    drawer: (page) =>
      page
        .locator('div.rounded-2xl')
        .filter({
          hasText: /(Bandeja de laminados|Slicer Tray|Bandeja de fatiados|Coda slicer)/i,
        })
        .filter({
          has: page.getByRole('button', {
            name: /(Revisar en Bandeja|Review in Slicer Tray|Revisar na Bandeja|Rivedi nella Coda)/i,
          }),
        })
        .last(),
    drawerReviewBtn: (page) =>
      page.getByRole('button', {
        name: /(Revisar en Bandeja|Review in Slicer Tray|Revisar na Bandeja|Rivedi nella Coda)/i,
      }),
    inboxHeading: (page) =>
      page.locator('h1', {
        hasText: /(Bandeja de laminados|Slicer Tray|Bandeja de fatiados|Coda slicer)/i,
      }),
    statusTab: (page, labelRegex) => page.getByRole('button', { name: labelRegex }),
    selectAllBtn: (page) =>
      page.getByRole('button', {
        name: /(Seleccionar todos los pendientes|Select all pending|Selecionar todos os pendentes|Seleziona tutti in sospeso|Deseleccionar todos|Deselect all|Desmarcar todos|Deseleziona tutti)/i,
      }),
    batchPrintBtn: (page) =>
      page.getByRole('button', {
        name: /(Registrar seleccionados como impresos|Mark selected as printed|Marcar selecionados como impressos|Segna selezionati come stampati)/i,
      }),
    batchDiscardBtn: (page) =>
      page.getByRole('button', {
        name: /(Descartar seleccionados|Discard selected|Descartar selecionados|Scarta selezionati)/i,
      }),
    jobCard: (page, nameOrText) =>
      page
        .locator('div.rounded-2xl')
        .filter({ hasText: nameOrText })
        .filter({
          has: page.getByRole('button', {
            name: /(Lo imprimí|Printed it|Imprimi|Stampato|Re-imprimir|Re-print|Reimprimir|Ristampa)/i,
          }),
        })
        .first(),
    slotGramsInput: (card, idx = 0) => card.locator('input[title*="slot"]').nth(idx),
    slotRollSelect: (card, idx = 0) => card.locator('select').nth(idx),
    printBtn: (card) =>
      card.getByRole('button', { name: /^(Lo imprimí|Printed it|Imprimi|Stampato)$/i }),
    partialFailBtn: (card) =>
      card.getByRole('button', {
        name: /(Falló \/ parcial|Failed \/ partial|Falhou \/ parcial|Fallita \/ parziale)/i,
      }),
    discardBtn: (card) =>
      card.getByRole('button', {
        name: /(No lo imprimí|Did not print|Não imprimi|Non stampato)/i,
      }),
    reprintBtn: (card) =>
      card.getByRole('button', { name: /(Re-imprimir|Re-print|Reimprimir|Ristampa)/i }),
    failedModal: (page) =>
      page
        .locator('div.fixed.inset-0.z-50')
        .filter({
          hasText:
            /(Impresión fallida o parcial|Failed or partial print|Impressão com falha ou parcial|Stampa fallita o parziale)/i,
        }),
    failedPercentRange: (m) => m.locator('input[type="range"]'),
    failedConfirmBtn: (m) =>
      m.getByRole('button', {
        name: /(Confirmar descuento parcial|Confirm partial deduction|Confirmar desconto parcial|Conferma detrazione parziale)/i,
      }),
    companionModal: (page) =>
      page
        .locator('div.fixed.inset-0.z-50')
        .filter({
          hasText:
            /(¿Qué imprimiste en esta sesión\?|What did you print in this session\?|O que você imprimiu nesta sessão\?|Cosa hai stampato in questa sessione\?)/i,
        }),
  },

  SettingsView: {
    themeBtn: (page, theme) => {
      const rx = {
        system: /^(Sistema|System)$/i,
        dark: /^(Modo Oscuro|Dark Mode|Modo Escuro|Modalit[àa] Scura)$/i,
        light: /^(Modo Claro|Light Mode|Modo Claro|Modalit[àa] Chiara)$/i,
      }[theme];
      if (!rx) throw new Error(`Unknown theme: ${theme}`);
      return page
        .locator('div.rounded-2xl')
        .filter({
          hasText: /Tema de interfaz|Tema da interface|Interface Theme|Tema dell[’']interfaccia/i,
        })
        .getByRole('button', { name: rx });
    },
    langBtn: (page, lang) => {
      const rx = {
        es: /Español/i,
        en: /English/i,
        pt: /Portugu[eê]s/i,
        it: /Italiano/i,
      }[lang];
      if (!rx) throw new Error(`Unknown language: ${lang}`);
      return page
        .locator('div.rounded-2xl')
        .filter({
          hasText:
            /Idioma de la interfaz|Idioma da interface|Interface Language|Lingua dell[’']interfaccia|Language/i,
        })
        .getByRole('button', { name: rx });
    },
    repeatTourBtn: (page) =>
      page.getByRole('button', {
        name: /(Repetir tour|Reiniciar tour|Restart tour|Ripeti tour|Riavvia tour)/i,
      }),
    currencySection: (page) =>
      page
        .locator('div.rounded-2xl')
        .filter({
          hasText: /Moneda e importes|Currency & amounts|Currency|Moeda e valores|Valuta e importi/i,
        }),
    currencyPill: (page, code) =>
      page.locator(`[data-testid="settings-currency-${code}"]`).or(
        SEL.SettingsView.currencySection(page).getByRole('button', {
          name:
            code === 'COP'
              ? /^COP/i
              : new RegExp(`^${code === '$' ? '\\$' : code}$`, 'i'),
        }),
      ),
    currencyCustomInput: (page) =>
      SEL.SettingsView.currencySection(page).locator('input[type="text"]'),
    watchedFolderInput: (page) =>
      page.getByPlaceholder(
        /(Ninguna carpeta seleccionada|No folder selected|Nenhuma pasta selecionada|Nessuna cartella selezionata)/i,
      ),
    watchedFolderBrowseBtn: (page) =>
      page.getByRole('button', { name: /(Examinar|Browse|Procurar|Sfoglia)\.\.\./i }),
    watchedFolderClearBtn: (page) =>
      page.locator(
        'button[title="Desactivar vigilancia"], button[title="Disable folder watch"], button[title="Desativar monitoramento"], button[title="Disattiva monitoraggio"]',
      ),
    dbSection: (page) =>
      page
        .locator('div.rounded-2xl')
        .filter({
          hasText: /(Base de datos local|Local Database|Banco de dados local|Database locale)/i,
        }),
    dbPathValue: (page) =>
      SEL.SettingsView.dbSection(page).locator('span.font-mono.text-text.select-all'),
    backupDbBtn: (page) =>
      page.getByRole('button', {
        name: /(Crear copia de seguridad|Create backup|Criar backup|Crea backup) \(\.db\)/i,
      }),
    restoreDbBtn: (page) =>
      page.getByRole('button', {
        name: /(Restaurar copia de seguridad|Restore backup|Restaurar backup|Ripristina backup) \(\.db\)/i,
      }),
    exportJsonBtn: (page) =>
      page.getByRole('button', {
        name: /(Exportar JSON completo|Export full JSON|Esporta JSON completo)/i,
      }),
    exportCsvBtn: (page) =>
      page.getByRole('button', {
        name: /(Exportar rollos a CSV|Export spools to CSV|Exportar carret[eé]is para CSV|Esporta bobine in CSV)/i,
      }),
    importFileBtn: (page) =>
      page.getByRole('button', {
        name: /(Importar archivo|Import file|Importar arquivo|Importa file) \(JSON \/ CSV\)/i,
      }),
    reloadSeedBtn: (page) =>
      page.getByRole('button', {
        name: /(Recargar rollos de ejemplo|Reload demo spools|Recarregar carret[eé]is de exemplo|Ricarica bobine di esempio)/i,
      }),
    clearSeedBtn: (page) =>
      page.getByRole('button', {
        name: /(Borrar rollos de ejemplo|Clear demo spools|Apagar carret[eé]is de exemplo|Cancella bobine di esempio)/i,
      }),
    donateWompiBtn: (page) => page.getByRole('button', { name: /Wompi/i }),
    donatePayPalBtn: (page) => page.getByRole('button', { name: /PayPal/i }),
    versionFooter: (page) =>
      page
        .locator('[data-testid="settings-version-footer"]')
        .or(page.locator('div.font-mono', { hasText: /Filoteca v\d+\.\d+\.\d+.*100% Offline/i })),
  },

  Toasts: {
    toastContainer: (page) => page.locator('div.fixed.bottom-4.right-4.z-50'),
    toastByTitle: (page, titleRegex) =>
      SEL.Toasts.toastContainer(page)
        .locator('div.pointer-events-auto')
        .filter({ has: page.locator('h4', { hasText: titleRegex }) }),
    toastUndoBtn: (page) =>
      SEL.Toasts.toastContainer(page).getByRole('button', {
        name: /^(Deshacer|Undo|Desfazer|Annulla)$/i,
      }),
    toastActionBtn: (toast, labelRegex) => toast.getByRole('button', { name: labelRegex }),
  },

  ToolsView: {
    toolsTabQuote: (page) =>
      page
        .locator('[data-testid="tools-tab-quote"]')
        .or(page.getByRole('button', { name: /(Cotizador|Quote|Orçamento|Preventivo|Calculadora)/i }))
        .or(page.getByRole('tab', { name: /(Cotizador|Quote|Orçamento|Preventivo|Calculadora)/i })),
    toolsTabBatch: (page) =>
      page
        .locator('[data-testid="tools-tab-batch"]')
        .or(page.getByRole('button', { name: /(Lotes|Batch|Lote|Lotti)/i }))
        .or(page.getByRole('tab', { name: /(Lotes|Batch|Lote|Lotti)/i })),
    toolsTabMath: (page) =>
      page
        .locator('[data-testid="tools-tab-math"]')
        .or(
          page.getByRole('button', {
            name: /(Matemática|Math|Tara|Tare|Secado|Drying|Calcoli|Essiccazione)/i,
          }),
        )
        .or(
          page.getByRole('tab', {
            name: /(Matemática|Math|Tara|Tare|Secado|Drying|Calcoli|Essiccazione)/i,
          }),
        ),
    quoteAddSpoolBtn: (page) =>
      page
        .locator('[data-testid="quote-add-spool"]')
        .or(
          page.getByRole('button', {
            name: /(Añadir bobina|Add spool|Adicionar carretel|Aggiungi bobina)/i,
          }),
        ),
    quoteCopyBtn: (page) =>
      page
        .locator('[data-testid="quote-copy-btn"]')
        .or(
          page.getByRole('button', {
            name: /(Copiar resumen|Copiar cotización|Copy quote|Copiar orçamento|Copia riepilogo)/i,
          }),
        ),
    quoteSaveBtn: (page) =>
      page
        .locator('[data-testid="quote-save-btn"]')
        .or(page.getByRole('button', { name: /(Guardar|Exportar|Save|Salvar|Salva)/i })),
    quoteTotalOutput: (page) => page.locator('[data-testid="quote-total-output"]'),
    batchSelectFilesBtn: (page) =>
      page
        .locator('[data-testid="batch-select-files-btn"]')
        .or(
          page.getByRole('button', {
            name: /(Seleccionar archivos|Select files|Selecionar arquivos|Seleziona file)/i,
          }),
        ),
    batchSendQuoteBtn: (page) =>
      page
        .locator('[data-testid="batch-send-quote-btn"]')
        .or(
          page.getByRole('button', {
            name: /(Calcular precio|Calculate price|Calcular preço|Calcola prezzo|Enviar a Cotizador|Send to Quote|Enviar para Orçamento)/i,
          }),
        ),
    batchSendInboxBtn: (page) =>
      page
        .locator('[data-testid="batch-send-inbox-btn"]')
        .or(
          page.getByRole('button', {
            name: /(Enviar a Bandeja|Send to Tray|Enviar para Bandeja|Invia alla Coda)/i,
          }),
        ),
    tareGrossInput: (page) => page.locator('[data-testid="tare-gross-input"]'),
    tareEmptyInput: (page) => page.locator('[data-testid="tare-empty-input"]'),
    tareApplyRollBtn: (page) =>
      page
        .locator('[data-testid="tare-apply-roll-btn"]')
        .or(
          page.getByRole('button', {
            name: /(Aplicar al rollo|Apply to spool|Aplicar ao carretel|Applica alla bobina)/i,
          }),
        ),
  },
};
