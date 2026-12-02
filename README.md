# PyConsole+

Console et éditeur Python qui tournent **entièrement dans le navigateur** (Pyodide / WebAssembly), sans serveur.

## Fonctionnalités
- Éditeur avec coloration, indentation automatique et exécution par `Ctrl+Entrée` (ou de la sélection seule)
- Console interactive (REPL) : blocs multi-lignes, historique ↑/↓, complétion avec `Tab`, `await` au plus haut niveau
- Chargement automatique des paquets à l'import (numpy, pandas, matplotlib, sympy…) et `%pip install paquet` pour le reste
- Graphiques matplotlib affichés directement dans la console
- Panneau « Variables » en direct, `input()` fonctionnel
- Ouvrir / enregistrer un `.py`, lien de partage du code, sauvegarde automatique, thème clair/sombre, mise en page mobile

## Mise en ligne avec GitHub Pages
```bash
cd pyconsole-plus
git init -b main
git add .
git commit -m "PyConsole+"
git remote add origin https://github.com/VOTRE_NOM/pyconsole-plus.git
git push -u origin main
```
Puis sur GitHub : **Settings → Pages → Source : Deploy from a branch → `main` / `(root)`**.
Le site sera disponible sur `https://VOTRE_NOM.github.io/pyconsole-plus/`.

Avec la CLI GitHub : `gh repo create pyconsole-plus --public --source=. --push`, puis activez Pages comme ci-dessus.

> Le premier chargement télécharge Python (~10 Mo) depuis jsDelivr ; les suivants sont mis en cache.

## Nouveautés
- Autocomplétion dans l'éditeur, `Ctrl+/` pour commenter, ligne en erreur surlignée, durée d'exécution
- Bouton « Réinitialiser », taille de police réglable, séparateur éditeur/console redimensionnable
- L'exemple par défaut ne demande plus aucune saisie (l'exemple « Saisie (input) » reste disponible)
