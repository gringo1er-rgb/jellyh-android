![JellyH Android v0.2.0 — Obsidian Pulse](docs/banner-v0.2.0.png)

## Aperçu de l’interface (Obsidian Pulse)

| Accueil | Fiche film & distribution | Fiche acteur & filmographie |
| :---: | :---: | :---: |
| <img src="docs/screenshots/accueil.jpg" alt="Accueil JellyH Android" width="240"> | <img src="docs/screenshots/fiche-film.jpg" alt="Fiche film JellyH Android" width="240"> | <img src="docs/screenshots/fiche-acteur.jpg" alt="Fiche acteur JellyH Android" width="240"> |

| Téléchargements hors ligne | Connexion rapide (Quick Connect) |
| :---: | :---: |
| <img src="docs/screenshots/telechargements.jpg" alt="Téléchargements JellyH Android" width="240"> | <img src="docs/screenshots/connexion-rapide.jpg" alt="Connexion rapide JellyH Android" width="240"> |

## Nouveauté 0.2.6 — Fiches acteurs cliquables avec filmographie

- Appuyer sur une vignette d’acteur dans la « Distribution » d’un film ou d’un épisode ouvre sa fiche dédiée (portrait, dates/lieu de naissance, biographie extensible et grilles **Films** / **Séries**, y compris apparitions en invité, bundle TV **0.5.6**).
- Même signature que les versions précédentes : mise à jour directe sans désinstallation.

## Nouveauté 0.2.5 — Correction des épisodes orphelins (ex. dossier Temp)

- Plus d’épisodes de séries aléatoires ni de file de lecture polluée pour les fichiers vidéo isolés dans un dossier temporaire (bundle TV **0.5.4**).
- Même signature que les versions précédentes : mise à jour directe sans désinstallation.

## Nouveauté 0.2.4 — Correction effective des tuiles séries en doublon

- Intègre le bundle web régénéré (**0.5.3**) corrigeant définitivement les tuiles séries en doublon et la navigation sur l’accueil.
- Même signature que les versions précédentes : mise à jour directe sans désinstallation.

## Nouveauté 0.2.3 — Correction des tuiles séries en doublon

- **Plus de tuiles série en double ni de blocage de navigation** dans « Ajouts récents » et les médiathèques (dédoublonnage par `item.Id` et correction de `/Items/Latest`, bundle TV **0.5.2**).
- Même signature que les versions précédentes : mise à jour directe sans désinstallation.

## Nouveauté 0.2.2 — Résumé complet sur les fiches film et épisode

- **Voir tout le résumé sur les fiches Film et Épisode** : aperçu étendu jusqu’à 4 lignes sur mobile et, dès qu’un résumé est tronqué, bouton **« Résumé complet »** (ou appui direct sur le texte du résumé) ouvrant une fenêtre vitrée Obsidian Pulse défilable au doigt, fermée via le bouton Retour Android ou « Fermer ».
- **Accueil et médiathèques inchangés** : le résumé compact reste identique sur l’accueil, les médiathèques et les fiches série/saison.
- Basée sur la **v0.2.1** (même signature : mise à jour directe sans désinstallation) avec bundle TV **0.5.1**.

## Nouveauté 0.2.1 — Autorisation Connexion rapide (Quick Connect)

- **Autoriser un client par Connexion rapide** : bouton « **Connexion rapide** » directement dans la barre supérieure vitrée pour saisir le code à 6 chiffres affiché sur un autre appareil (TV Samsung, navigateur, PC…) et l’autoriser en un clic (`POST /QuickConnect/Authorize`).
- **Interface Obsidian Pulse** : modale vitrée centrée, champ code numérique dédié, sélection du compte à autoriser pour les administrateurs, avertissement explicite si la connexion rapide est désactivée côté serveur (`GET /QuickConnect/Enabled`), et fermeture au bouton Retour Android / Échap / appui extérieur.
- Basée directement sur la **v0.2.0** (mise à jour sur place sans désinstallation).

## Nouveauté 0.2.0 — Refonte visuelle Obsidian Pulse

- **Interface modernisée et harmonisée avec JellyH Music** : palette noire obsidienne (`#070911`), surfaces vitrées translucides (*glassmorphism*), dégradé signature cyan → indigo → violet (`#00D8F5` → `#5B7CFA` → `#8B5CF6`) sur le bouton **Lire**, les barres de progression et les accents actifs.
- **Barre de navigation basse repensée** : onglets **Accueil**, **Médiathèques** et **Téléchargements** avec icônes vectorielles SVG et pastille active lumineuse, barre haute vitrée et icône réglages vectorielle.
- **Cartes et fiches cinéma** : affiches arrondies avec relief et retour tactile au toucher, badges *Vu* / *Non vu* revisités, panneaux **Médiathèques**, **Téléchargements** (états colorés + barre de progression dégradée), **Tri**, **Options** et **Infos média** modernisés, ainsi que les écrans de connexion/sélection de serveur.
- **Écran de démarrage & plein écran vidéo** : démarrage sur fond obsidienne à halo cyan-violet (sans flash) et gestion moderne des barres système Android (`WindowInsetsController`).

## Icône adaptative Android — 0.1.35

L’icône du lanceur utilise un fond bleu nuit uni et le monogramme JellyH sans texte, centré pour rester entier sous les masques Android. Cette réédition ne change ni la version ni les données de l’application.

## Nouveauté 0.1.27 — onglet Téléchargements

- **Troisième onglet « Téléchargements »**, visible **uniquement si le compte est autorisé au téléchargement** sur le serveur Jellyfin (option « Télécharger » du profil). Les films et épisodes proposent alors un bouton « Télécharger » sur leur fiche ; la progression, l'état et la reprise en cas d'erreur se suivent dans l'onglet.
- **Dossier de destination paramétrable** : par défaut `Android/data/app.jellyh.android/files/Download/JellyH`, bouton « Changer… » pour choisir n'importe quel dossier (carte SD comprise) via l'explorateur Android ; le choix est mémorisé.
- Les fichiers téléchargés restent sur l'appareil et sont utilisables hors connexion (lecteur vidéo du système ou de l'app) ; la suppression se fait depuis l'onglet.
- Bundle JellyH TV **0.4.20**.

## Nouveauté 0.1.26 — recherche au clavier physique

- La page **Rechercher** accepte le clavier réel (téléphones à clavier physique/Bluetooth, tablette + clavier) : frappe directe, lancement après une courte pause, retour arrière, sortie Échap. Le clavier virtuel reste la voie principale à la télécommande comme au doigt.
- Bundle JellyH TV **0.4.19**.

## Nouveauté 0.1.25 — tuiles illustrées et titres supprimés tolérés

- **Tuiles des Médiathèques illustrées** : chaque bibliothèque affiche son image de couverture (avec voile dégradé pour garder le nom lisible) ; Favoris garde un fond neutre.
- **Clic sur un titre supprimé** (effacé du serveur mais encore proposé par l’accueil) : au lieu d’un écran blanc en apparence figé, la fiche affiche « **Titre indisponible** » avec un bouton Retour actif.
- Bundle JellyH TV **0.4.18**.

# JellyH Android 0.1.24

Première version téléphone/tablette, Android 8 ou ultérieur avec Android System WebView à jour. Utilise le client Web JellyH TV 0.4.22 embarqué dans une activité Android : accueil compact, rangées tactiles, fond anthracite optionnel, accès aux médiathèques et fiches, lecteur Jellyfin Web. Le serveur est à choisir à la première ouverture. Préférer HTTPS hors du réseau local. Aucun serveur ni identifiant n’est embarqué. Pas de Chromecast ni d’interface dédiée Android TV.

## Nouveauté 0.1.24 — navigation par onglets

- **Barre d’onglets en bas de l’écran** : **Accueil** (vos rangées, sans le menu des bibliothèques) et **Médiathèques** (grille de toutes les bibliothèques du compte, plus Favoris). Le bandeau du haut ne garde que le logo, la version et l’engrenage « Options de l’accueil ».
- Le bouton système **retour** ferme d’abord le panneau Médiathèques, puis remonte la pile de pages comme avant.
- Les médiathèques s’ouvrent désormais en pages de 48 titres (bundle TV 0.4.17) et la **lecture d’une série** démarre le bon épisode (endpoint `/Shows/NextUp`). Vérifié sur émulateur (smoke + gestes tactiles réels).

## Nouveauté 0.1.23 — lecture des séries corrigée

- **Bouton « Lecture » sur une fiche série** : la recherche du prochain épisode non vu passait par un paramètre `seriesId` que le serveur ignore silencieusement sur `/Items` — un contenu d'une autre médiathèque pouvait démarrer. Utilise désormais l'endpoint officiel `/Shows/NextUp` (épisode à reprendre calculé par le serveur), avec repli sur le premier épisode si tout est vu.
- Bundle JellyH TV **0.4.17** (pagination des médiathèques, retour de fiche fidèle, loupe sous la rangée de menu). Mise à jour sans désinstallation (même clé de signature). Vérification : `sha256sum -c SHA256SUMS.txt`.

## 0.1.22 — médiathèques paginées, plus réactives

- Les médiathèques chargent les titres **par pages de 48** au lieu de tout charger d’un coup : ouverture plus rapide, mémoire maîtrisée, et accès à l’intégralité du catalogue (au-delà du millième titre) via les boutons « Page précédente / suivante ».
- Une erreur réseau affiche un message et un bouton **Réessayer** au lieu d’une médiathèque vide ; un catalogue qui rétrécit se recale sur la dernière page valide.
- Les changements de tri pendant un chargement ne se marchent plus mutuellement ; le retour depuis une fiche retrouve exactement l’affiche ouverte, même si une page arrivait en retard.
- Sur petit écran, la **loupe descend sous la rangée de menu** : les gestes horizontaux qui démarrent près du bord droit ne déclenchent plus la recherche par erreur.
- Bundle JellyH TV **0.4.16** (+ correctifs de focus). Mise à jour sans désinstallation (même clé de signature). Vérification : `sha256sum -c SHA256SUMS.txt`.

## 0.1.21 — loupe souris et sortie de recherche débloquée

- **Loupe au pointeur/souris** : la loupe réagit désormais aussi aux événements `pointerup`/`touchend` (en plus du `click`), avec anti-rebond — elle fonctionne à la souris, au pavé tactile et aux télécommandes à pointeur, plus seulement au tap doigt.
- **Sortie de la recherche débloquée** : la page de recherche (route React) libère maintenant le routeur interne (événement `viewshow`) — la touche **Retour** (Escape, 10009 Samsung, 461 webOS), le bouton « ← » et la **flèche gauche** du clavier virtuel (depuis la première colonne) ramènent enfin à l'écran précédent au lieu de geler la navigation.
- Bundle JellyH TV **0.4.15**. Mise à jour sans désinstallation (même clé de signature). Vérification : `sha256sum -c SHA256SUMS.txt`.

## 0.1.20 — loupe de recherche

- Une petite **loupe** ronde apparaît en haut à droite de l'accueil, des médiathèques, des fiches et de la recherche : un clic ouvre directement la recherche.
- La recherche propose des filtres **Tout / Films / Séries / Épisodes**, et retient le choix (localStorage, il survit au rechargement de la vue).
- Au doigt : la loupe est une cible tactile d'environ 48 px, distincte du lien « Rechercher » du menu.

## 0.1.19 — numéro de version

- Le numéro de version s'affiche en petit sous le logo, dans le rail de gauche (accueil, médiathèques, fiches, recherche). Bundle JellyH TV 0.4.12. Mise à jour sans désinstallation (même clé de signature).

## 0.1.18 — vraies affiches (captures d'épisodes exclues)

- Cause trouvée dans les données du serveur : l'image « Primary » d'un épisode est une capture de scène (paysage). Les cartes d'accueil affichent désormais l'affiche de la saison, sinon de la série — plus jamais une capture déguisée en affiche. Bundle JellyH TV 0.4.11. Mise à jour sans désinstallation (même clé de signature).

## 0.1.17 — affiche de la série en secours

- Épisodes en accueil : affiche de la saison, sinon affiche de la série (cas « Dexter : Resurrection »), jamais de fond d'écran. Chaîne d'images identique au client officiel. Bundle JellyH TV 0.4.10. Mise à jour sans désinstallation (même clé de signature).

## 0.1.16 — affiches réelles uniquement

- L'accueil n'affiche plus que de vraies affiches verticales (affiche propre ou affiche de la série pour un épisode). Les fonds d'écran ne sont jamais déguisés en affiches ; un contenu sans affiche obtient un placeholder soigné (dégradé + initiales). Bundle JellyH TV 0.4.9. Mise à jour sans désinstallation (même clé de signature).

## 0.1.15 — accueil tout en affiches

- Fini le mélange affiches / fonds d'écran sur l'accueil : toutes les vignettes sont des affiches verticales, les épisodes (« À suivre », « Reprendre ») affichent l'affiche de leur série. Bundle JellyH TV 0.4.8. Mise à jour sans désinstallation (même clé de signature).

## 0.1.14 — tri séries par date d'ajout du dernier épisode

- Nouvelle option « Date d'ajout du dernier épisode » pour les séries : c'est elle qui remonte une série quand un épisode vient d'arriver (la date du dossier Série ne bouge pas). L'ancien « Date d'ajout » devient « Date d'ajout de la série ». Bundle JellyH TV 0.4.7. Mise à jour sans désinstallation (même clé de signature).

## 0.1.13 — tris par type de médiathèque

- Films : nouvelle option « Date de sortie ». Séries : nouvelle option « Sortie du dernier épisode » (date du dernier épisode diffusé), comme le client web officiel. Bundle JellyH TV 0.4.6. Mise à jour sans désinstallation (même clé de signature).

## 0.1.12 — tri mémorisé

- Le tri choisi dans une médiathèque (ex. « Date d'ajout ») survit désormais au rechargement provoqué par le tiré-à-rafrachir : il était auparavant remis à « Titre ▲ » à chaque scan. Bundle JellyH TV 0.4.5. Mise à jour sans désinstallation (même clé de signature).

## 0.1.11 — flèche de retour

- Une petite flèche « ← » discrète apparaît sur les **fiches**, dans les **médiathèques** et en tête de la **recherche** : retour à la page précédente (ou accueil si arrivée par lien direct). Le geste de retour système et la touche Retour restent inchangés.
- Bundle synchronisé sur JellyH TV 0.4.4. Mise à jour sans désinstallation (même clé de signature).

## 0.1.10 — le tiré déclenche l’analyse du serveur

- Glisser le contenu vers le bas ne recharge plus seulement la vue : l’analyse du serveur est déclenchée sur le périmètre de l’écran courant, avec les paramètres de « Analyser les nouveaux fichiers et les fichiers mis à jour » du client web officiel (`metadataRefreshMode=Default`, `imageRefreshMode=Default`).
- Accueil → scan de toutes les médiathèques ; médiathèque → cette médiathèque (nouveaux fichiers et modifications) ; fiche film ou épisode → cet élément ; fiche série ou saison → analyse récursive, les nouveaux épisodes sont détectés. La page se recharge ensuite.
- 0.1.9 avait introduit l’appel ciblé par écran (`jellyhScopedRefresh`) ; 0.1.10 ajoute les paramètres de détection que Jellyfin 12 exige (l’ancien paramètre `Recursive` y est ignoré).

## 0.1.4 — lu/non lu interactif

- Le badge lu / non lu de la fiche est un bouton : il affiche la valeur réelle du serveur et permet de marquer un film, une saison, une série ou un épisode comme vu ou non vu.
- La distribution reprend la photo de la personne même quand l’acteur n’a pas d’élément dédié (repli sur son identifiant), initiales en dernier recours.

## 0.1.3 — navigation série (identique à la TV)

- Depuis la fiche d’une série, valider une saison ouvre désormais la **liste des épisodes** de cette saison.
- Depuis une liste d’épisodes, valider un épisode ouvre sa **fiche** : résumé, état lu / non lu, bouton de lecture et distribution de l’épisode. La lecture ne démarre plus directement.

## 0.1.2 — distribution à la fiche

- La fiche d’un film, d’une série ou d’un épisode affiche désormais la distribution : photo de l’acteur (à défaut ses initiales), nom et rôle, en rangée défilable. Seuls les acteurs sont listés (réalisateurs et techniciens exclus).

## 0.1.1 — gestes tactiles

- Dérouler la barre de bibliothèques ou une rangée ne déclenche plus d’ouverture involontaire d’une médiathèque : le glissement est distingué du toucher, et le gestionnaire d’onglets historique de Jellyfin ne capte plus le défilement horizontal de l’accueil.
- Le geste de retour revient à l’accueil (ou ferme le panneau d’options, le tiroir ou l’OSD vidéo) au lieu de quitter l’application ; il n’envoie l’app en arrière-plan qu’une fois à l’accueil ou sur l’écran de sélection de serveur.

## Compilation et vérification

L’APK signé le plus récent est déposé à la racine du dépôt (fichier LFS) et joint à chaque release GitHub.

Avec JDK 17, Gradle 8.7 et Android SDK 34 : `python3 prepare_web.py /chemin/jellyh-tizen` à partir de la base Web de [JellyH TV 0.3.9](https://github.com/gringo1er-rgb/jellyh-tv/tree/v0.3.9) compilée (`www/`), puis `gradle assembleDebug lintDebug`. Pour une release, fournir `JELLYH_SIGNING_FILE` (keystore PKCS12, alias `jellyh`) et `JELLYH_SIGNING_PASSWORD`, puis `gradle assembleRelease`. Ne pas mettre le keystore ou ses secrets dans le projet. Utiliser la même clé pour permettre la mise à jour sans désinstallation.

`tests/verify_apk.py` vérifie la signature, le lanceur et les ressources. Pour le test Android, installer le build debug sur l’émulateur API 34, lancer `app.jellyh.android/.JellyHActivity`, transférer le socket `webview_devtools_remote_<pid>` vers le port 18805 par ADB et lancer `PLAYWRIGHT_MODULE=/chemin/playwright-core node tests/android_smoke.cjs`. Avec `JELLYH_TEST_MP4=/chemin/fixture.mp4`, le test vérifie aussi la lecture d’un film H.264/AAC servi par le serveur de test. L’émulateur ne valide pas les codecs et réglages d’un téléphone physique. Les licences originales Jellyfin sont embarquées.
