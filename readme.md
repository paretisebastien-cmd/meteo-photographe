# Météo Photographe — Multi-modèles

Outil gratuit de prévision météo multi-modèles pour photographes.
Données : Open-Meteo (météo) + NOAA OVATION (aurore).

## Fonctionnalités

- Comparaison ECMWF / GFS / ICON
- Probabilité d'aurore boréale (NOAA OVATION)
- Occasions photographiques : mer de nuages, ciel embrasé, nuit étoilée, givre, aurore
- Graphique de couverture nuageuse sur 3 jours
- 15 villes françaises prédéfinies + coordonnées personnalisées
- Mode clair / sombre

## Déploiement sur GitHub Pages

1. Créez un dépôt public `meteo-photographe`
2. Poussez `index.html`, `app.js`, `README.md`
3. Settings → Pages → Branch: `main`, Folder: `/ (root)` → Save
4. Site en ligne sur `https://votre-username.github.io/meteo-photographe/`

## Sources de données

- Météo multi-modèles : [Open-Meteo](https://open-meteo.com/) (gratuit, sans clé, 10 000 appels/jour)
- Probabilité d'aurore : [NOAA SWPC OVATION](https://services.swpc.noaa.gov/json/ovation_aurora_latest.json) (gratuit, sans clé)
- Graphique : [Chart.js](https://www.chartjs.org/) (CDN jsDelivr)
- Bannière : image Unsplash (hotlink)

## Limites

- Prévision d'aurore fiable à ~30 minutes (nowcast OVATION)
- Les modèles régionaux ont une couverture limitée
- Le jugement « occasions photographiques » est heuristique, à vérifier sur le terrain
