# LUDO MALI 🇲🇱

Jeu mobile de Ludo, pensé pour Android et iOS.

## État du projet

**Version 0.1 — fondation de l'application.** Cette première étape installe le squelette Expo et une première interface mobile. Les règles complètes du Ludo, les comptes, le multijoueur et les traductions seront ajoutés progressivement.

## Technologies

- React Native et Expo
- JavaScript
- EAS Build pour produire un APK Android

## Démarrer

```bash
npm install
npx expo start
```

## Générer un APK Android

Installer/configurer EAS CLI, puis :

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

Le profil `preview` est configuré pour produire un APK installable directement sur Android.

## Langues prévues

Français, Bambara et Anglais.

## Modes prévus

- Invité
- Compte Google / téléphone
- Partie locale hors ligne
- Multijoueur en ligne

Les connexions et fonctions réseau seront intégrées dans les prochaines versions.
