Draw.loadPlugin(function (ui) {
  const WEBHOOK_URL = 'https://script.google.com/macros/s/AKfycbwGuVVcaYyOinkF6EQ67CZbPWu-QGGAT0f2AlijtCnRK-RD8wm7ItmtcITnllQnViWV/exec';

  /**
   * Convertit le HTML généré par draw.io en texte brut propre.
   */
  function cleanHtml(rawHtml) {
    if (!rawHtml) return '';

    const htmlWithBreaks = String(rawHtml)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(div|p|li|tr|h[1-6])>/gi, '\n')
      .replace(/&nbsp;/gi, ' ');

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = htmlWithBreaks;

    const text = tempDiv.textContent || tempDiv.innerText || '';
    return text
      .replace(/\u00A0/g, ' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  /**
   * Extrait le texte nettoyé d'une cellule mxGraph.
   */
  function getCellText(graph, cell) {
    if (!cell) return '';
    const rawValue = graph.convertValueToString(cell);
    return cleanHtml(rawValue);
  }

  /**
   * Concatène le texte de toutes les cellules de la page active.
   */
  function extractFullContext(graph) {
    const cells = graph.getModel().cells;
    const chunks = [];

    if (!cells) return '';

    Object.keys(cells).forEach(function (id) {
      const cell = cells[id];
      if (cell && (cell.vertex || cell.edge)) {
        const text = getCellText(graph, cell);
        if (text) {
          chunks.push(text);
        }
      }
    });

    return chunks.join('\n---\n');
  }

  /**
   * Envoie les données extraites au webhook Google Apps Script.
   */
  function sendToSecondBrain(targetText, pageName, fullContext) {
    if (!WEBHOOK_URL || WEBHOOK_URL === 'VOTRE_URL_WEBHOOK_APPS_SCRIPT') {
      ui.editor.setStatus('Erreur : WEBHOOK_URL non configurée.');
      return;
    }

    ui.editor.setStatus('Envoi vers 2ND BRAIN en cours...');

    fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8'
      },
      body: JSON.stringify({
        targetText: targetText,
        pageName: pageName,
        fullContext: fullContext
      })
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('HTTP ' + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        if (data && data.status === 'success') {
          const count = data.cardsCreated || 1;
          ui.editor.setStatus(
            '2ND BRAIN : ' + count + ' carte(s) créée(s) avec succès.'
          );
        } else {
          const msg = (data && data.message) || 'Erreur inconnue du serveur.';
          ui.editor.setStatus('Erreur 2ND BRAIN : ' + msg);
        }
      })
      .catch(function (error) {
        console.error('[2ND BRAIN Plugin]', error);
        ui.editor.setStatus('Échec de l’envoi vers 2ND BRAIN : ' + error.message);
      });
  }

  // Interception du menu contextuel de draw.io
  const originalCreatePopupMenu = ui.menus.createPopupMenu;

  ui.menus.createPopupMenu = function (menu, cell, evt) {
    originalCreatePopupMenu.apply(this, arguments);

    const graph = ui.editor.graph;
    const selectedCell = graph.getSelectionCell();
    const targetText = getCellText(graph, selectedCell);

    if (selectedCell && targetText.length > 0) {
      menu.addSeparator();

      const item = menu.addItem(
        'Ajouter à 2ND BRAIN',
        null,
        function () {
          const pageName =
            ui.currentPage && typeof ui.currentPage.getName === 'function'
              ? ui.currentPage.getName()
              : 'Sans titre';
          const fullContext = extractFullContext(graph);

          sendToSecondBrain(targetText, pageName, fullContext);
        },
        null
      );

      if (item) {
        item.style.color = '#1E8449';
        item.style.fontWeight = 'bold';
      }
    }
  };
});