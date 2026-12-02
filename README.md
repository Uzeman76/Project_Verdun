# Verdun 1916 : Ceux Qui Restent

Un jeu narratif à choix multiples inspiré des séries **Telltale Games** et **Soldats Inconnus (Valiant Hearts)**, plongeant le joueur au cœur de la bataille de Verdun (février – juin 1916), avec **portraits 3D temps réel** et **système de romance approfondi**.

## Lancer le jeu

Double-cliquez directement sur **[Verdun1916.exe](./Verdun1916.exe)** à la racine du dossier.
- Exécutable Windows autonome (`win-x64` single-file) : toutes les illustrations, les cartes de profondeur 3D, l'interface et le moteur sonore procédural sont intégrés directement dans le `.exe`.
- Les sauvegardes automatiques sont conservées dans `%LOCALAPPDATA%\Verdun1916\savegame.json`.

## Nouveautés : 3D Temps Réel & Romance Approfondie

### Rendu 3D des Personnages
- **Portraits WebGL en relief** ([portrait3d.js](./src/Verdun1916/wwwroot/portrait3d.js)) : chaque personnage dispose d'une carte de profondeur (`*_depth.png`) extrudée en maillage 3D, avec éclairage dynamique qui suit le regard, respiration subtile, pivot d'entrée façon Telltale et lueur chaleureuse selon l'affection.
- **Cartes 3D à inclinaison parallaxe** dans le Carnet de Campagne, le Carnet des Cœurs et l'écran de fin.

### 3 Routes Romantiques, Correspondance & Jalousie
1. **Claire Beaumont** — Infirmière volontaire sous les voûtes de Verdun *(douceur, devoir et blessure secrète)*.
2. **Margaux Delval** — Conductrice d'ambulance & peintre de Montparnasse *(liberté, audace et croquis au fusain)*.
3. **Léonie de Varennes** — Marraine de guerre & violoniste du Théâtre aux Armées *(correspondance épistolaire, cage dorée et liberté en musique)*.

- **Atelier de correspondance interactif** : rédigez votre lettre au front paragraphe par paragraphe avec aperçu en direct.
- **Paliers d'affection & choix verrouillés** (*Curiosité → Complicité → Tendresse → Amour → Âme sœur*).
- **Permission à Bar-le-Duc**, **scène de confrontation/jalousie** si vous courtisez plusieurs femmes à la fois, et **11 dénouements romantiques** combinés aux **6 fins historiques**.

## Raccourcis Clavier

- `1` à `4` : Sélectionner un choix de dialogue ou d'action
- `Espace` ou `Entrée` : Afficher instantanément la réplique / Continuer
- `C` : Ouvrir le **Carnet des Cœurs & Correspondances**
- `R` : Ouvrir le **Carnet de Campagne & Relations**
- `H` : Ouvrir le **Journal des Dialogues**
- `M` : Activer / Couper l'ambiance sonore
- `F11` ou `Alt + Entrée` : Basculer en mode **Plein Écran**
