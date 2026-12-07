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


## Comptes joueurs Firebase

L'application contient maintenant un écran de création de compte et de connexion par e-mail et mot de passe. L'authentification utilise Firebase Authentication et conserve la session sur l'appareil grâce à AsyncStorage.

### Configuration nécessaire

1. Ouvre la console Firebase : https://console.firebase.google.com/
2. Crée un projet Firebase nommé **LUDO MALI**.
3. Dans les paramètres du projet, ajoute une application **Web** pour obtenir la configuration Firebase (apiKey, authDomain, projectId, messagingSenderId et appId).
4. Dans **Authentication → Sign-in method**, active **E-mail/Mot de passe**.
5. Remplace les valeurs `YOUR_...` dans `firebase.js` par les valeurs de la configuration de ton projet.
6. Installe les dépendances avec `npm install`, puis lance l'application avec `npx expo start`.

Les clés de configuration Firebase pour une application cliente ne sont pas des mots de passe de compte de service. Ne place jamais de clé privée ou de fichier de compte de service dans l'application.

**Important :** cette étape met en place la création de compte, la connexion et la persistance de la session. La synchronisation en ligne des pièces, avatars et statistiques dans une base Firestore est une étape distincte à configurer ensuite.
