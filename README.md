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
6. Ouvre **Firestore Database → Créer une base de données** dans la console Firebase.
7. Dans l'onglet **Règles** de Firestore, copie le contenu de `firestore.rules` de ce dépôt, puis publie les règles.
8. Remplace les valeurs `YOUR_...` dans `firebase.js` par la configuration de ton application Firebase.
9. Installe les dépendances avec `npm install`, puis lance l'application avec `npx expo start`.

Les clés de configuration Firebase pour une application cliente ne sont pas des mots de passe de compte de service. Ne place jamais de clé privée ou de fichier de compte de service dans l'application.

**Important :** cette étape met en place la création de compte, la connexion et la persistance de la session. La synchronisation en ligne des pièces, avatars et statistiques dans une base Firestore est une étape distincte à configurer ensuite.


### Synchronisation cloud du profil

Une fois Firebase configuré et Firestore créé, LUDO MALI charge le profil du joueur depuis `users/{uid}` après connexion, puis synchronise le pseudonyme, l'avatar, les pièces, les avatars débloqués, les statistiques, la langue et la date du bonus quotidien.

Les règles du fichier `firestore.rules` limitent la lecture et l'écriture au propriétaire du compte Firebase. Publie ces règles dans la console Firebase avant d'utiliser la synchronisation.

La configuration Firebase réelle n'est pas incluse dans le dépôt : remplace les valeurs `YOUR_...` de `firebase.js` avec celles de ton propre projet. Les changements de code ne créent pas automatiquement le projet Firebase ni la base Firestore.
