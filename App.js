import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth, db, firebaseConfigured, createUserWithEmailAndPassword, signInWithEmailAndPassword, onAuthStateChanged, signOut } from './firebase';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { createGame, roll as rollGame, movePawn, skipTurn, getTrackIndex, chooseAIPawn } from './game/engine';
import { TRACK_CELLS, HOME_LANES, BASE_SLOTS } from './game/board';
import {
  SafeAreaView,
  View,
  Text,
  Pressable,
  StyleSheet,
  StatusBar,
  ScrollView,
  TextInput,
  Animated,
  Easing
} from 'react-native';

const C = {
  bg: '#050B08',
  panel: '#0D1B14',
  panel2: '#14291E',
  green: '#22E58B',
  gold: '#F4C96B',
  cream: '#F8F4E8',
  muted: '#A9BBAF',
  red: '#F05A55',
  blue: '#4B91F0',
  yellow: '#F5C84C'
};

const translations = {
  fr: { play: 'JOUER', quick: 'Partie locale', online: 'Multijoueur en ligne', guest: 'Continuer comme invité', profile: 'PROFIL JOUEUR', ranking: 'CLASSEMENT', settings: 'PARAMÈTRES', coming: 'Bientôt disponible', language: 'Langue', roll: 'LANCER LE DÉ', turn: 'Tour du joueur', back: 'RETOUR' },
  bm: { play: 'KƆRƆ', quick: 'Kɛlɛ ka kɛ yan', online: 'Kɛlɛ Internet kan', guest: 'Taa i tɔgɔ tɛ', profile: 'JƆN KƆRƆ', ranking: 'SƐBƐN', settings: 'LABƐN', coming: 'N bɛ na', language: 'Kan', roll: 'DƐ LƐN', turn: 'Jɔn ka waati', back: 'SƐGƐN' },
  en: { play: 'PLAY', quick: 'Local game', online: 'Online multiplayer', guest: 'Continue as guest', profile: 'PLAYER PROFILE', ranking: 'LEADERBOARD', settings: 'SETTINGS', coming: 'Coming soon', language: 'Language', roll: 'ROLL DICE', turn: "Player's turn", back: 'BACK' }
};

const colors = [C.red, C.blue, C.yellow, C.green];
const labels = ['Joueur 1', 'Joueur 2', 'Joueur 3', 'Joueur 4'];
const STORAGE_KEY = '@ludo_mali_player_v1';
const getTodayKey = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };

const AVATAR_SHOP = [{ emoji: '🐘', price: 100, name: 'Éléphant' }, { emoji: '🦅', price: 120, name: 'Aigle' }, { emoji: '🐆', price: 150, name: 'Panthère' }, { emoji: '👑', price: 250, name: 'Roi' }, { emoji: '⚽', price: 80, name: 'Champion' }, { emoji: '🎯', price: 80, name: 'Précision' }, { emoji: '🎲', price: 80, name: 'Chance' }, { emoji: '🇲🇱', price: 50, name: 'Drapeau du Mali' }];

const BOARD_SKINS = [
  { id: 'emerald', name: 'ÉMERAUDE', icon: '💚', description: 'Vert profond et détails dorés', base: ['#F05A5555', '#4B91F055', '#F5C84C55', '#22E58B55'], lanes: ['#F05A5588', '#4B91F088', '#F5C84C88', '#22E58B88'], track: '#FFFDF6', safe: '#F5D987', neutral: '#F7F4E9', center: '#E8DDBF', border: '#D7B45F' },
  { id: 'mali', name: 'MALI', icon: '🇲🇱', description: 'Couleurs inspirées du drapeau malien', base: ['#D94B4555', '#397BC855', '#E5B83D55', '#239B6155'], lanes: ['#D94B4588', '#397BC888', '#E5B83D88', '#239B6188'], track: '#F4F0DF', safe: '#D7B75E', neutral: '#F1E7CC', center: '#E3C77D', border: '#D9A83D' },
  { id: 'royal', name: 'ROYAL', icon: '👑', description: 'Marbre sombre et or royal', base: ['#702D3C66', '#29466F66', '#80632166', '#245B4666'], lanes: ['#702D3C99', '#29466F99', '#80632199', '#245B4699'], track: '#E9E0CF', safe: '#CDA85B', neutral: '#D7CCB8', center: '#BDA36F', border: '#E2BE70' }
];

function PawnDot({ color, selected, disabled = false, onPress }) {
  return (
    <Pressable disabled={disabled} onPress={onPress} style={[styles.pawnDot, { backgroundColor: color, borderColor: selected ? C.gold : '#FFFFFF', borderWidth: selected ? 3 : 1, opacity: disabled ? 0.75 : 1 }]}>
      <View style={styles.pawnShine} />
    </Pressable>
  );
}

function Tile({ color, children }) {
  return <View style={[styles.tile, { backgroundColor: color }]}>{children}</View>;
}



function Board({ game, onChoosePawn, selectedBoard = 'emerald' }) {
  const skin = BOARD_SKINS.find(item => item.id === selectedBoard) || BOARD_SKINS[0];
  const occupants = new Map();
  const addToken = (row, col, token) => {
    const key = row + '-' + col;
    if (!occupants.has(key)) occupants.set(key, []);
    occupants.get(key).push(token);
  };

  game.pawns.forEach((pawns, player) => pawns.forEach((progress, pawn) => {
    if (progress === -1) {
      const [row, col] = BASE_SLOTS[player][pawn];
      addToken(row, col, { player, pawn });
    } else if (progress >= 0 && progress <= 50) {
      const [row, col] = TRACK_CELLS[getTrackIndex(player, progress)];
      addToken(row, col, { player, pawn });
    } else if (progress >= 51 && progress <= 55) {
      const [row, col] = HOME_LANES[player][progress - 51];
      addToken(row, col, { player, pawn });
    } else if (progress === 56) {
      addToken(7, 7, { player, pawn });
    }
  }));

  const renderCell = (row, col) => {
    const key = row + '-' + col;
    const tokens = occupants.get(key) || [];
    const trackIndex = TRACK_CELLS.findIndex(([r, c]) => r === row && c === col);
    const lanePlayer = HOME_LANES.findIndex(lane => lane.some(([r, c]) => r === row && c === col));
    // Orientation du plateau fourni : rouge en haut-gauche, vert en haut-droite,
    // jaune en bas-droite et bleu en bas-gauche.
    const basePlayer = row > 8 && col < 6 ? 0
      : row > 8 && col > 8 ? 1
      : row < 6 && col > 8 ? 2
      : row < 6 && col < 6 ? 3 : -1;
    const baseSlotPlayer = BASE_SLOTS.findIndex(slots => slots.some(([r, c]) => r === row && c === col));
    const isHouse = basePlayer >= 0;
    const isInnerHouse = isHouse && row % 9 >= 1 && row % 9 <= 4 && col % 9 >= 1 && col % 9 <= 4;
    const isCenter = row >= 6 && row <= 8 && col >= 6 && col <= 8;
    const isSafe = trackIndex >= 0 && [0,8,13,21,26,34,39,47].includes(trackIndex);
    const isStart = [0,13,26,39].includes(trackIndex);

    let backgroundColor = skin.neutral;
    if (isHouse) backgroundColor = skin.base[basePlayer];
    if (isInnerHouse) backgroundColor = '#FFFDF6';
    if (lanePlayer >= 0) backgroundColor = colors[lanePlayer];
    if (trackIndex >= 0) backgroundColor = '#FFFFFF';
    if (isCenter) {
      backgroundColor = skin.neutral;
      if (row === 6 && col === 7) backgroundColor = colors[2];
      if (row === 7 && col === 8) backgroundColor = colors[1];
      if (row === 8 && col === 7) backgroundColor = colors[0];
      if (row === 7 && col === 6) backgroundColor = colors[3];
      if (row === 7 && col === 7) backgroundColor = '#FFFDF6';
    }

    return (
      <View key={key} style={[
        styles.gridCell,
        { backgroundColor, borderColor: isInnerHouse ? '#FFFDF6' : '#B9B3A4' },
        baseSlotPlayer >= 0 && {
          backgroundColor: '#FFFDF6',
          borderColor: colors[baseSlotPlayer],
          borderWidth: 1.5,
          borderRadius: 999,
          margin: 1.5
        },
        isCenter && row === 7 && col === 7 && {
          backgroundColor: '#FFFDF6',
          borderColor: skin.border,
          borderWidth: 1.5,
          borderRadius: 99
        }
      ]}>
        {tokens.length > 0 ? (
          <View style={styles.gridTokens}>
            {tokens.map(token => {
              const active = token.player === game.currentPlayer && game.validPawns.includes(token.pawn);
              return (
                <Pressable
                  key={token.player + '-' + token.pawn}
                  disabled={!active}
                  onPress={() => onChoosePawn(token.pawn)}
                  accessibilityRole="button"
                  accessibilityLabel={`Pion ${token.pawn + 1}, joueur ${token.player + 1}${active ? ', déplacement possible' : ''}`}
                  style={[
                    styles.gridPawn,
                    {
                      backgroundColor: colors[token.player],
                      borderColor: active ? C.gold : '#FFFFFF',
                      borderWidth: active ? 2.5 : 1,
                      opacity: active ? 1 : 0.98,
                      elevation: active ? 5 : 2,
                      transform: [{ scale: active ? 1.08 : 1 }]
                    }
                  ]}
                />
              );
            })}
          </View>
        ) : baseSlotPlayer >= 0 ? (
          <View style={{ width: '42%', height: '42%', borderRadius: 99, backgroundColor: colors[baseSlotPlayer], opacity: 0.18 }} />
        ) : trackIndex >= 0 ? (
          <Text style={{
            color: isStart ? colors[[0,13,26,39].indexOf(trackIndex)] : (isSafe ? skin.border : '#B9B3A4'),
            fontSize: isStart ? 9 : 8,
            fontWeight: '900'
          }}>{isStart ? '➤' : isSafe ? '★' : ''}</Text>
        ) : isCenter && row === 7 && col === 7 ? (
          <Text style={{ fontSize: 7, fontWeight: '900', color: '#25372C' }}>HOME</Text>
        ) : null}
      </View>
    );
  };

  return (
    <View style={[styles.boardGrid, { borderColor: skin.border, backgroundColor: skin.neutral }]}>
      {Array.from({ length: 15 }, (_, row) => (
        <View key={row} style={styles.gridRow}>
          {Array.from({ length: 15 }, (_, col) => renderCell(row, col))}
        </View>
      ))}
    </View>
  );
}

export default function App() {
  const [language, setLanguage] = useState('fr');
  const [screen, setScreen] = useState('home');
  const [gameMode, setGameMode] = useState('local');
  const [selectedBoard, setSelectedBoard] = useState('emerald');
  const [aiDifficulty, setAiDifficulty] = useState('medium');
  const [game, setGame] = useState(createGame);
  const [rolls, setRolls] = useState(0);
  const [playerName, setPlayerName] = useState('Joueur Mali');
  const [playerAvatar, setPlayerAvatar] = useState('🦁');
  const [wins, setWins] = useState(0);
  const [gamesPlayed, setGamesPlayed] = useState(0);
  const [points, setPoints] = useState(0);
  const [coins, setCoins] = useState(300);
  const [ownedAvatars, setOwnedAvatars] = useState(['🦁', '😎']);
  const [lastBonusDate, setLastBonusDate] = useState(null);
  const [storageLoaded, setStorageLoaded] = useState(false);
  const dailyBonusClaimed = lastBonusDate === getTodayKey();
  const [shopMessage, setShopMessage] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authMode, setAuthMode] = useState('login');
  const [authUser, setAuthUser] = useState(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authMessage, setAuthMessage] = useState('');
  const [cloudReadyUid, setCloudReadyUid] = useState(null);
  const [cloudStatus, setCloudStatus] = useState('');
  const resultRecorded = useRef(false);
  const [isRolling, setIsRolling] = useState(false);
  const diceAnimation = useRef(new Animated.Value(0)).current;
  const dice = game.dice || 1;
  const turn = game.currentPlayer;
  const t = translations[language];
  const diceRotation = diceAnimation.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '720deg'] });
  const diceScale = diceAnimation.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.22, 1] });

  useEffect(() => {
    let active = true;
    async function loadPlayerData() {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw && active) {
          const saved = JSON.parse(raw);
          if (typeof saved.playerName === 'string') setPlayerName(saved.playerName);
          if (typeof saved.playerAvatar === 'string') setPlayerAvatar(saved.playerAvatar);
          if (Array.isArray(saved.ownedAvatars) && saved.ownedAvatars.length) setOwnedAvatars(saved.ownedAvatars);
          if (Number.isFinite(saved.coins)) setCoins(Math.max(0, saved.coins));
          if (Number.isFinite(saved.wins)) setWins(Math.max(0, saved.wins));
          if (Number.isFinite(saved.gamesPlayed)) setGamesPlayed(Math.max(0, saved.gamesPlayed));
          if (Number.isFinite(saved.points)) setPoints(Math.max(0, saved.points));
          if (typeof saved.lastBonusDate === 'string' || saved.lastBonusDate === null) setLastBonusDate(saved.lastBonusDate);
          if (['fr', 'bm', 'en'].includes(saved.language)) setLanguage(saved.language);
          if (BOARD_SKINS.some(item => item.id === saved.selectedBoard)) setSelectedBoard(saved.selectedBoard);
        }
      } catch (error) {
        console.warn('Impossible de charger les données du joueur :', error);
      } finally {
        if (active) setStorageLoaded(true);
      }
    }
    loadPlayerData();
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!firebaseConfigured || !auth) return;
    const unsubscribe = onAuthStateChanged(auth, user => setAuthUser(user));
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authUser || !db) {
      setCloudReadyUid(null);
      setCloudStatus('');
      return;
    }
    let active = true;
    setCloudReadyUid(null);
    setCloudStatus('Chargement du profil en ligne…');
    async function loadCloudProfile() {
      try {
        const profileRef = doc(db, 'users', authUser.uid);
        const snapshot = await getDoc(profileRef);
        if (!active) return;
        if (snapshot.exists()) {
          const saved = snapshot.data();
          if (typeof saved.playerName === 'string') setPlayerName(saved.playerName);
          if (typeof saved.playerAvatar === 'string') setPlayerAvatar(saved.playerAvatar);
          if (Array.isArray(saved.ownedAvatars) && saved.ownedAvatars.length) setOwnedAvatars(saved.ownedAvatars);
          if (Number.isFinite(saved.coins)) setCoins(Math.max(0, saved.coins));
          if (Number.isFinite(saved.wins)) setWins(Math.max(0, saved.wins));
          if (Number.isFinite(saved.gamesPlayed)) setGamesPlayed(Math.max(0, saved.gamesPlayed));
          if (Number.isFinite(saved.points)) setPoints(Math.max(0, saved.points));
          if (typeof saved.lastBonusDate === 'string' || saved.lastBonusDate === null) setLastBonusDate(saved.lastBonusDate);
          if (['fr', 'bm', 'en'].includes(saved.language)) setLanguage(saved.language);
        } else {
          await setDoc(profileRef, {
            playerName, playerAvatar, wins, gamesPlayed, points, coins,
            ownedAvatars, lastBonusDate, language, createdAt: serverTimestamp()
          });
        }
        if (active) {
          setCloudReadyUid(authUser.uid);
          setCloudStatus('Profil synchronisé');
        }
      } catch (error) {
        console.warn('Erreur de chargement du profil cloud :', error);
        if (active) setCloudStatus('Synchronisation impossible. Vérifie Internet et Firestore.');
      }
    }
    loadCloudProfile();
    return () => { active = false; };
  }, [authUser?.uid]);

  useEffect(() => {
    if (!authUser || !db || cloudReadyUid !== authUser.uid) return;
    const profileRef = doc(db, 'users', authUser.uid);
    setDoc(profileRef, {
      playerName, playerAvatar, wins, gamesPlayed, points, coins,
      ownedAvatars, lastBonusDate, language, updatedAt: serverTimestamp()
    }, { merge: true }).then(() => {
      setCloudStatus('Profil synchronisé');
    }).catch(error => {
      console.warn('Erreur de sauvegarde du profil cloud :', error);
      setCloudStatus('Sauvegarde cloud en attente');
    });
  }, [authUser?.uid, cloudReadyUid, playerName, playerAvatar, wins, gamesPlayed, points, coins, ownedAvatars, lastBonusDate, language]);

  useEffect(() => {
    if (!storageLoaded) return;
    const playerData = { playerName, playerAvatar, wins, gamesPlayed, points, coins, ownedAvatars, lastBonusDate, language, selectedBoard };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(playerData)).catch(error => {
      console.warn('Impossible de sauvegarder les données du joueur :', error);
    });
  }, [storageLoaded, playerName, playerAvatar, wins, gamesPlayed, points, coins, ownedAvatars, lastBonusDate, language, selectedBoard]);

  async function submitAuth() {
    if (!firebaseConfigured || !auth) {
      setAuthMessage('Firebase n’est pas encore configuré. Ajoute les identifiants de ton projet dans firebase.js.');
      return;
    }
    if (!authEmail.trim() || !authPassword) {
      setAuthMessage('Entre ton adresse e-mail et ton mot de passe.');
      return;
    }
    if (authPassword.length < 6) {
      setAuthMessage('Le mot de passe doit contenir au moins 6 caractères.');
      return;
    }
    setAuthBusy(true);
    setAuthMessage('');
    try {
      if (authMode === 'register') {
        await createUserWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        setAuthMessage('Compte créé avec succès !');
      } else {
        await signInWithEmailAndPassword(auth, authEmail.trim(), authPassword);
        setAuthMessage('Connexion réussie !');
      }
      setAuthPassword('');
    } catch (error) {
      const messages = {
        'auth/email-already-in-use': 'Cette adresse e-mail possède déjà un compte.',
        'auth/invalid-email': 'Cette adresse e-mail n’est pas valide.',
        'auth/weak-password': 'Choisis un mot de passe plus solide (6 caractères minimum).',
        'auth/invalid-credential': 'Adresse e-mail ou mot de passe incorrect.',
        'auth/user-not-found': 'Aucun compte ne correspond à cette adresse.',
        'auth/network-request-failed': 'Connexion Internet indisponible. Réessaie.'
      };
      setAuthMessage(messages[error.code] || 'Impossible de se connecter. Vérifie la configuration Firebase.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function logout() {
    if (!auth) return;
    try { await signOut(auth); setAuthMessage('Déconnexion effectuée.'); }
    catch (error) { setAuthMessage('La déconnexion a échoué. Réessaie.'); }
  }

  function startGame(mode = 'local') {
    resultRecorded.current = false;
    setGameMode(mode);
    setGame(createGame());
    setScreen('game');
  }

  useEffect(() => {
    if (screen === 'game' && game.status === 'finished' && !resultRecorded.current) {
      resultRecorded.current = true;
      setGamesPlayed(value => value + 1);
      if (game.winner === 0) {
        setWins(value => value + 1);
        setPoints(value => value + 100);
        setCoins(value => value + 100);
      }
    }
  }, [screen, game.status, game.winner]);

  useEffect(() => {
    if (screen !== 'game' || gameMode !== 'ai' || game.status !== 'playing' || game.currentPlayer === 0) return;
    const timer = setTimeout(() => {
      setGame(current => {
        if (current.status !== 'playing' || current.currentPlayer === 0) return current;
        if (current.dice === null) return rollGame(current);
        if (current.validPawns.length === 0) return skipTurn(current);
        const selectedPawn = chooseAIPawn(current, aiDifficulty);
        return selectedPawn === null ? skipTurn(current) : movePawn(current, selectedPawn);
      });
    }, game.dice === null ? 900 : 750);
    return () => clearTimeout(timer);
  }, [screen, gameMode, aiDifficulty, game.status, game.currentPlayer, game.dice, game.validPawns]);

  function rollDice() {
    if (game.dice !== null || game.status !== 'playing' || isRolling) return;
    setIsRolling(true);
    diceAnimation.setValue(0);
    Animated.timing(diceAnimation, {
      toValue: 1,
      duration: 720,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true
    }).start(({ finished }) => {
      if (finished) {
        setGame(current => rollGame(current));
        setRolls(value => value + 1);
      }
      setIsRolling(false);
    });
  }

  function choosePawn(index) {
    setGame(current => movePawn(current, index));
  }

  function claimDailyBonus() {
    if (dailyBonusClaimed) return;
    setCoins(value => value + 100);
    setLastBonusDate(getTodayKey());
  }

  function buyAvatar(item) {
    if (ownedAvatars.includes(item.emoji)) {
      setPlayerAvatar(item.emoji);
      setShopMessage(`${item.name} est déjà à toi !`);
      return;
    }
    if (coins < item.price) {
      setShopMessage('Pas assez de pièces. Continue à jouer pour en gagner.');
      return;
    }
    setCoins(value => value - item.price);
    setOwnedAvatars(value => [...value, item.emoji]);
    setPlayerAvatar(item.emoji);
    setShopMessage(`${item.name} acheté ! Il est maintenant ton avatar.`);
  }

  function passTurn() {
    setGame(current => skipTurn(current));
  }

  if (!storageLoaded) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="light-content" backgroundColor={C.bg} />
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
          <Text style={styles.logo}>LUDO <Text style={{ color: C.gold }}>MALI</Text></Text>
          <Text style={styles.note}>Chargement de ton profil et de tes pièces…</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar barStyle="light-content" backgroundColor={C.bg} />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.top}>
          <View>
            <Text style={styles.eyebrow}>LE JEU QUI NOUS RASSEMBLE</Text>
            <Text style={styles.logo}>LUDO <Text style={{ color: C.gold }}>MALI</Text></Text>
          </View>
          <View style={styles.flag}><Text style={{ fontSize: 20 }}>🇲🇱</Text></View>
        </View>

        {screen === 'auth' ? (
          <>
            <View style={styles.gameHeader}>
              <Pressable onPress={() => setScreen('home')}><Text style={styles.back}>‹ {t.back}</Text></Pressable>
              <Text style={styles.section}>COMPTE JOUEUR</Text>
              <Text style={styles.round}>🇲🇱</Text>
            </View>
            <View style={styles.authCard}>
              <Text style={styles.authEmoji}>🔐</Text>
              <Text style={styles.authTitle}>{authMode === 'register' ? 'Créer mon compte' : 'Bienvenue !'}</Text>
              <Text style={styles.authSubtitle}>Ton profil, tes pièces et tes avatars seront synchronisés avec ton compte.</Text>
              {!firebaseConfigured ? (
                <Text style={styles.authWarning}>Configuration nécessaire : crée un projet Firebase, active l’authentification par e-mail/mot de passe, puis renseigne les paramètres dans firebase.js.</Text>
              ) : null}
              <Text style={styles.fieldLabel}>ADRESSE E-MAIL</Text>
              <TextInput value={authEmail} onChangeText={setAuthEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" placeholder="exemple@email.com" placeholderTextColor={C.muted} style={styles.nameInput} editable={!authBusy} />
              <Text style={styles.fieldLabel}>MOT DE PASSE</Text>
              <TextInput value={authPassword} onChangeText={setAuthPassword} secureTextEntry autoComplete={authMode === 'register' ? 'new-password' : 'password'} placeholder="6 caractères minimum" placeholderTextColor={C.muted} style={styles.nameInput} editable={!authBusy} />
              <Pressable style={[styles.primary, authBusy && { opacity: 0.6 }]} onPress={submitAuth} disabled={authBusy || !firebaseConfigured}>
                <Text style={styles.primaryText}>{authBusy ? 'PATIENTE…' : authMode === 'register' ? 'CRÉER MON COMPTE' : 'SE CONNECTER'}</Text>
              </Pressable>
              <Pressable style={styles.authSwitch} onPress={() => { setAuthMode(authMode === 'register' ? 'login' : 'register'); setAuthMessage(''); }}>
                <Text style={styles.authSwitchText}>{authMode === 'register' ? 'Déjà inscrit ? Se connecter' : 'Nouveau joueur ? Créer un compte'}</Text>
              </Pressable>
              {!!authMessage && <Text style={styles.note}>{authMessage}</Text>}
              {!!authUser && <View style={styles.signedInBox}><Text style={styles.signedInText}>Connecté : {authUser.email}</Text><Text style={styles.signedInText}>{cloudStatus || 'Préparation de la synchronisation…'}</Text><Pressable onPress={logout}><Text style={styles.authSwitchText}>Se déconnecter</Text></Pressable></View>}
            </View>
          </>
        ) : screen === 'shop' ? (
          <>
            <View style={styles.gameHeader}>
              <Pressable onPress={() => setScreen('home')}><Text style={styles.back}>‹ {t.back}</Text></Pressable>
              <Text style={styles.section}>BOUTIQUE D’AVATARS</Text>
              <Text style={styles.round}>🪙 {coins}</Text>
            </View>
            <View style={styles.shopIntro}>
              <Text style={styles.shopIntroTitle}>Personnalise ton style !</Text>
              <Text style={styles.shopIntroText}>Débloque des avatars avec tes pièces virtuelles.</Text>
            </View>
            <View style={styles.shopGrid}>
              {AVATAR_SHOP.map(item => {
                const owned = ownedAvatars.includes(item.emoji);
                return (
                  <View key={item.emoji} style={styles.shopItem}>
                    <Text style={styles.shopEmoji}>{item.emoji}</Text>
                    <Text style={styles.shopName}>{item.name}</Text>
                    <Text style={styles.shopPrice}>{owned ? 'DÉBLOQUÉ' : `🪙 ${item.price}`}</Text>
                    <Pressable style={[styles.shopButton, owned && styles.shopOwned]} onPress={() => buyAvatar(item)}>
                      <Text style={[styles.shopButtonText, owned && styles.shopOwnedText]}>{owned ? (playerAvatar === item.emoji ? 'ÉQUIPÉ' : 'ÉQUIPER') : 'ACHETER'}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
            {!!shopMessage && <Text style={styles.note}>{shopMessage}</Text>}
          </>
        ) : screen === 'boards' ? (
          <>
            <View style={styles.gameHeader}>
              <Pressable onPress={() => setScreen('home')}><Text style={styles.back}>‹ {t.back}</Text></Pressable>
              <Text style={styles.section}>CHOISIR MON PLATEAU</Text>
              <Text style={styles.round}>🎨</Text>
            </View>
            <View style={styles.shopIntro}>
              <Text style={styles.shopIntroTitle}>Ton Ludo, ton univers</Text>
              <Text style={styles.shopIntroText}>Choisis l’apparence du plateau. Ton choix sera conservé sur cet appareil.</Text>
            </View>
            {BOARD_SKINS.map(skin => (
              <Pressable key={skin.id} onPress={() => setSelectedBoard(skin.id)} style={[styles.boardSkinCard, selectedBoard === skin.id && styles.boardSkinSelected]}>
                <View style={[styles.boardSkinPreview, { backgroundColor: skin.neutral, borderColor: skin.border }]}>
                  <View style={[styles.boardSkinBlock, { backgroundColor: skin.base[0] }]} />
                  <View style={[styles.boardSkinBlock, { backgroundColor: skin.base[1] }]} />
                  <View style={[styles.boardSkinBlock, { backgroundColor: skin.base[2] }]} />
                  <View style={[styles.boardSkinBlock, { backgroundColor: skin.base[3] }]} />
                  <View style={[styles.boardSkinCenter, { backgroundColor: skin.center }]}><Text style={{ fontSize: 17 }}>{skin.icon}</Text></View>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.boardSkinName}>{skin.name}</Text>
                  <Text style={styles.boardSkinDescription}>{skin.description}</Text>
                </View>
                <Text style={styles.boardSkinCheck}>{selectedBoard === skin.id ? '✓' : '›'}</Text>
              </Pressable>
            ))}
            <Pressable style={styles.primary} onPress={() => setScreen('home')}><Text style={styles.primaryText}>VALIDER MON PLATEAU ✓</Text></Pressable>
          </>
        ) : screen === 'profile' ? (
          <>
            <View style={styles.gameHeader}>
              <Pressable onPress={() => setScreen('home')}><Text style={styles.back}>‹ {t.back}</Text></Pressable>
              <Text style={styles.section}>MON PROFIL</Text>
              <Text style={styles.round}>🇲🇱</Text>
            </View>
            <View style={styles.profileHero}>
              <Text style={styles.profileAvatar}>{playerAvatar}</Text>
              <Text style={styles.profileHeading}>{playerName || 'Joueur Mali'}</Text>
              <Text style={styles.profileCaption}>Joueur de LUDO MALI</Text>
            </View>
            <Text style={styles.section}>PERSONNALISER MON PROFIL</Text>
            <Text style={styles.fieldLabel}>MON PSEUDONYME</Text>
            <TextInput value={playerName} onChangeText={setPlayerName} maxLength={18} placeholder="Entre ton pseudo" placeholderTextColor={C.muted} style={styles.nameInput} />
            <Text style={styles.fieldLabel}>CHOISIR UN AVATAR</Text>
            <View style={styles.avatarGrid}>
              {ownedAvatars.map(avatar => (
                <Pressable key={avatar} onPress={() => setPlayerAvatar(avatar)} style={[styles.avatarChoice, playerAvatar === avatar && styles.avatarSelected]}><Text style={styles.avatarChoiceText}>{avatar}</Text></Pressable>
              ))}
            </View>
            <Text style={styles.section}>MES STATISTIQUES</Text>
            <View style={styles.stats}>
              <View><Text style={styles.statNum}>{gamesPlayed}</Text><Text style={styles.statLabel}>Parties jouées</Text></View>
              <View><Text style={styles.statNum}>{wins}</Text><Text style={styles.statLabel}>Victoires</Text></View>
              <View><Text style={styles.statNum}>{points}</Text><Text style={styles.statLabel}>Points</Text></View>
            </View>
            <Text style={styles.note}>{authUser ? `Compte connecté • ${cloudStatus || 'Synchronisation en cours…'}` : 'Ton profil est sauvegardé sur cet appareil. Connecte-toi pour activer la synchronisation cloud.'}</Text>
            <Pressable style={styles.primary} onPress={() => setScreen('home')}><Text style={styles.primaryText}>ENREGISTRER ET RETOUR</Text></Pressable>
          </>
        ) : screen === 'home' ? (
          <>
            <View style={styles.hero}>
              <Text style={styles.heroIcon}>🎲</Text>
              <Text style={styles.heroTitle}>Prêt à jouer ?</Text>
              <Text style={styles.heroSub}>Le plaisir du Ludo, aux couleurs du Mali.</Text>
              <Pressable style={styles.primary} onPress={() => startGame()}>
                <Text style={styles.primaryText}>{t.play}  →</Text>
              </Pressable>
            </View>
            <Pressable style={styles.menuCard} onPress={() => { setAuthMessage(''); setScreen('auth'); }}>
              <Text style={styles.menuIcon}>👤</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>{authUser ? 'Compte connecté' : 'Créer un compte / Se connecter'}</Text><Text style={styles.menuSub}>{authUser ? `${authUser.email} • ${cloudStatus || 'Synchronisation…'}` : 'Accès sécurisé à ton compte joueur'}</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <View style={styles.walletBar}>
              <View><Text style={styles.walletLabel}>TON PORTE-MONNAIE</Text><Text style={styles.walletCoins}>🪙 {coins} pièces</Text></View>
              <Pressable style={[styles.bonusButton, dailyBonusClaimed && styles.bonusClaimed]} onPress={claimDailyBonus} disabled={dailyBonusClaimed}><Text style={styles.bonusButtonText}>{dailyBonusClaimed ? 'BONUS REÇU ✓' : 'BONUS +100'}</Text></Pressable>
            </View>
            <Pressable style={styles.menuCard} onPress={() => { setShopMessage(''); setScreen('shop'); }}>
              <Text style={styles.menuIcon}>🛍️</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>Boutique d’avatars</Text><Text style={styles.menuSub}>Débloque de nouveaux styles avec tes pièces</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <Pressable style={styles.menuCard} onPress={() => setScreen('boards')}>
              <Text style={styles.menuIcon}>🎨</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>Choisir mon plateau</Text><Text style={styles.menuSub}>Plateau actuel : {BOARD_SKINS.find(item => item.id === selectedBoard)?.name || 'ÉMERAUDE'} • 3 styles disponibles</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <Text style={styles.section}>{t.quick.toUpperCase()}</Text>
            <Pressable style={styles.menuCard} onPress={() => startGame()}>
              <Text style={styles.menuIcon}>🎮</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>{t.quick}</Text><Text style={styles.menuSub}>Jusqu'à 4 joueurs sur le même appareil</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <Pressable style={styles.menuCard} onPress={() => startGame('ai')}>
              <Text style={styles.menuIcon}>🤖</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>Jouer contre l'ordinateur</Text><Text style={styles.menuSub}>Vous contre 3 adversaires intelligents</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <View style={styles.difficultyPanel}>
              <Text style={styles.difficultyTitle}>DIFFICULTÉ DE L’ORDINATEUR</Text>
              <View style={styles.difficultyRow}>
                {[['easy', 'FACILE'], ['medium', 'MOYEN'], ['hard', 'DIFFICILE']].map(([level, label]) => (
                  <Pressable key={level} onPress={() => setAiDifficulty(level)} style={[styles.difficultyButton, aiDifficulty === level && styles.difficultyActive]}>
                    <Text style={[styles.difficultyText, aiDifficulty === level && styles.difficultyTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.difficultyHint}>{aiDifficulty === 'easy' ? 'L’ordinateur joue simplement.' : aiDifficulty === 'hard' ? 'L’ordinateur cherche les captures et évite les menaces.' : 'Un adversaire équilibré.'}</Text>
            </View>
            <View style={[styles.menuCard, { opacity: 0.65 }]}>
              <Text style={styles.menuIcon}>🌍</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>{t.online}</Text><Text style={styles.menuSub}>{t.coming}</Text></View>
              <Text style={styles.lock}>🔒</Text>
            </View>
            <Text style={styles.section}>{t.profile}</Text>
            <Pressable style={styles.profileCard} onPress={() => setScreen('profile')}>
              <Text style={styles.profileCardAvatar}>{playerAvatar}</Text>
              <View style={{ flex: 1 }}><Text style={styles.menuTitle}>{playerName || 'Joueur Mali'}</Text><Text style={styles.menuSub}>{wins} victoire(s) • {points} points • {rolls} lancers</Text></View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
            <Text style={styles.section}>{t.language.toUpperCase()}</Text>
            <View style={styles.langRow}>
              {[['fr', '🇫🇷 FR'], ['bm', '🇲🇱 BM'], ['en', '🇬🇧 EN']].map(([key, name]) => (
                <Pressable key={key} onPress={() => setLanguage(key)} style={[styles.langButton, language === key && styles.langActive]}>
                  <Text style={[styles.langText, language === key && { color: C.bg }]}>{name}</Text>
                </Pressable>
              ))}
            </View>
            <Text style={styles.footer}>VERSION 0.1 • APERÇU DU JEU</Text>
          </>
        ) : (
          <>
            <View style={styles.gameHeader}>
              <Pressable onPress={() => setScreen('home')}><Text style={styles.back}>‹ {t.back}</Text></Pressable>
              <Text style={styles.section}>{gameMode === 'ai' ? 'CONTRE L’ORDINATEUR' : 'PARTIE LOCALE'}</Text>
              <Text style={styles.round}>#{rolls + 1}</Text>
            </View>
            <View style={styles.players}>
              {colors.map((color, i) => <View key={i} style={[styles.playerPill, turn === i && { borderColor: color, backgroundColor: '#1D3B2C' }]}><View style={[styles.dot, { backgroundColor: color }]} /><Text style={styles.playerText}>{gameMode === 'ai' && i > 0 ? 'IA ' + i : 'J' + (i + 1)}</Text></View>)}
            </View>
            <Board game={game} onChoosePawn={choosePawn} selectedBoard={selectedBoard} />
            <View style={styles.lanesPanel}>
              <Text style={styles.lanesTitle}>COULOIRS D’ARRIVÉE</Text>
              {colors.map((color, player) => {
                const lanePawns = game.pawns[player].filter(position => position >= 51 && position < 56).length;
                const finishedPawns = game.pawns[player].filter(position => position === 56).length;
                return (
                  <View key={player} style={styles.laneRow}>
                    <View style={[styles.dot, { backgroundColor: color }]} />
                    <Text style={styles.laneName}>J{player + 1}</Text>
                    <View style={styles.laneTrack}>
                      {Array.from({ length: 5 }, (_, step) => (
                        <View key={step} style={[styles.laneCell, { backgroundColor: step < lanePawns ? color : '#294536' }]} />
                      ))}
                    </View>
                    <Text style={styles.laneCount}>{finishedPawns}/4</Text>
                  </View>
                );
              })}
            </View>
            <View style={styles.dicePanel}>
              <View><Text style={styles.turnLabel}>{t.turn.toUpperCase()}</Text><Text style={styles.turnName}>{gameMode === 'ai' && turn > 0 ? 'Ordinateur ' + turn : labels[turn]}</Text></View>
              <Animated.View style={[styles.die, { transform: [{ rotate: diceRotation }, { scale: diceScale }] }]}><Text style={styles.dieText}>{isRolling ? '🎲' : game.dice ? ['⚀','⚁','⚂','⚃','⚄','⚅'][dice - 1] : '—'}</Text></Animated.View>
            </View>
            <Text style={styles.note}>{game.message}</Text>
            {game.status === 'finished' ? (
              <Pressable style={styles.primary} onPress={() => startGame()}><Text style={styles.primaryText}>NOUVELLE PARTIE  ↻</Text></Pressable>
            ) : gameMode === 'ai' && turn > 0 ? (
              <View style={styles.pawnPanel}><Text style={styles.pawnTitle}>🤖 L’ORDINATEUR JOUE…</Text></View>
            ) : game.dice === null ? (
              <Pressable style={[styles.primary, isRolling && { opacity: 0.7 }]} disabled={isRolling} onPress={rollDice}><Text style={styles.primaryText}>{isRolling ? 'LE DÉ TOURNE…' : `${t.roll}  🎲`}</Text></Pressable>
            ) : game.validPawns.length > 0 ? (
              <View style={styles.pawnPanel}>
                <Text style={styles.pawnTitle}>CHOISISSEZ UN PION</Text>
                <View style={styles.pawnRow}>
                  {game.validPawns.map(index => (
                    <Pressable key={index} style={[styles.pawnButton, { borderColor: colors[turn] }]} onPress={() => choosePawn(index)}>
                      <Text style={[styles.pawnButtonText, { color: colors[turn] }]}>PION {index + 1}</Text>
                      <Text style={styles.pawnProgress}>{game.pawns[turn][index] === -1 ? 'BASE' : `Case ${game.pawns[turn][index]}/56`}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : (
              <Pressable style={styles.secondary} onPress={passTurn}><Text style={styles.secondaryText}>PASSER LE TOUR</Text></Pressable>
            )}
            <View style={styles.scorePanel}>
              {labels.map((name, player) => (
                <View key={player} style={styles.scoreRow}>
                  <View style={[styles.dot, { backgroundColor: colors[player] }]} />
                  <Text style={styles.scoreName}>{name}</Text>
                  <Text style={styles.scoreValue}>{game.pawns[player].filter(position => position === 56).length} arrivés • {game.pawns[player].filter(position => position >= 51 && position < 56).length} couloir</Text>
                </View>
              ))}
            </View>
            <Text style={styles.note}>Plateau 15 × 15 : 52 cases de parcours, quatre bases et quatre couloirs d'arrivée.</Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  authCard: { backgroundColor: C.panel, borderRadius: 20, borderWidth: 1, borderColor: '#244B36', padding: 18, marginTop: 10 },
  authEmoji: { fontSize: 44, textAlign: 'center', marginBottom: 8 },
  authTitle: { color: C.cream, fontSize: 22, fontWeight: '900', textAlign: 'center' },
  authSubtitle: { color: C.muted, fontSize: 12, textAlign: 'center', marginTop: 7, marginBottom: 18 },
  authWarning: { color: C.gold, fontSize: 11, lineHeight: 17, backgroundColor: '#3B3420', borderRadius: 10, padding: 11, marginBottom: 15 },
  authSwitch: { minHeight: 48, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
  authSwitchText: { color: C.green, fontSize: 12, fontWeight: '800' },
  signedInBox: { backgroundColor: C.panel2, borderRadius: 12, padding: 12, marginTop: 12, alignItems: 'center' },
  signedInText: { color: C.cream, fontSize: 11, marginBottom: 7 },
  container: { paddingHorizontal: 18, paddingTop: 18, paddingBottom: 44 },
  
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 30, paddingHorizontal: 3, paddingTop: 8 },
   
  eyebrow: { color: C.green, fontSize: 10, letterSpacing: 2.2, fontWeight: '900', marginBottom: 5 }, 
  logo: { color: C.cream, fontSize: 34, fontWeight: '900', letterSpacing: 1.3 }, 
  flag: { width: 52, height: 52, borderRadius: 18, backgroundColor: C.panel2, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#42664F', elevation: 5 }, 
  hero: { backgroundColor: '#102D1E', borderRadius: 30, padding: 28, alignItems: 'center', borderWidth: 1.5, borderColor: '#B58A3B', marginBottom: 28, elevation: 12, shadowColor: '#19D77A', shadowOpacity: 0.20, shadowRadius: 20, shadowOffset: { width: 0, height: 8 } },
   
  heroIcon: { fontSize: 66, marginBottom: 14, textShadowColor: '#E8B84D', textShadowRadius: 18 },
   
  heroTitle: { color: '#FFF8E8', fontSize: 30, fontWeight: '900', letterSpacing: 0.8, textAlign: 'center' },
   
  heroSub: { color: '#C5D8CB', fontSize: 13, lineHeight: 21, textAlign: 'center', marginTop: 10, marginBottom: 20, paddingHorizontal: 10 },
   
  primary: { backgroundColor: C.green, borderRadius: 18, minHeight: 60, alignItems: 'center', justifyContent: 'center', width: '100%', marginTop: 12, elevation: 8, shadowColor: C.green, shadowOpacity: 0.34, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, borderWidth: 1, borderColor: '#8BFFBF' },
   
  primaryText: { color: '#052012', fontWeight: '900', fontSize: 15, letterSpacing: 1.2 }, 
  section: { color: C.gold, fontWeight: '900', fontSize: 11, letterSpacing: 1.7, marginBottom: 13, marginTop: 10 }, 
  menuCard: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: '#0E2117', borderRadius: 22, padding: 18, marginBottom: 13, borderWidth: 1, borderColor: '#315B42', elevation: 5, shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
   
  difficultyPanel: { backgroundColor: C.panel, borderRadius: 19, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: '#315B40' }, 
  difficultyTitle: { color: C.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 10 },
  difficultyRow: { flexDirection: 'row', gap: 7 },
  difficultyButton: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center', backgroundColor: C.panel2, borderWidth: 1, borderColor: '#345342' },
  difficultyActive: { backgroundColor: C.gold, borderColor: C.gold },
  difficultyText: { color: C.cream, fontSize: 9, fontWeight: '900' },
  difficultyTextActive: { color: C.bg },
  difficultyHint: { color: C.muted, fontSize: 10, marginTop: 9 },
  menuIcon: { fontSize: 25 }, menuTitle: { color: C.cream, fontSize: 14, fontWeight: '800' }, menuSub: { color: C.muted, fontSize: 11, marginTop: 4 }, arrow: { color: C.gold, fontSize: 28 }, lock: { fontSize: 17 },
  stats: { flexDirection: 'row', justifyContent: 'space-around', backgroundColor: C.panel, padding: 18, borderRadius: 17, marginBottom: 20 },
  walletBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#211B0D', borderWidth: 1.5, borderColor: '#B58A3B', borderRadius: 21, padding: 18, marginBottom: 16, elevation: 6, shadowColor: '#D6A94C', shadowOpacity: 0.16, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }, 
  walletLabel: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 }, walletCoins: { color: C.gold, fontSize: 18, fontWeight: '900', marginTop: 4 },
  bonusButton: { backgroundColor: C.gold, borderRadius: 10, paddingVertical: 10, paddingHorizontal: 12 }, bonusClaimed: { backgroundColor: C.panel2 }, bonusButtonText: { color: C.bg, fontSize: 10, fontWeight: '900' },
  shopIntro: { backgroundColor: C.panel, padding: 17, borderRadius: 16, marginBottom: 15, borderWidth: 1, borderColor: '#244B36' }, shopIntroTitle: { color: C.cream, fontSize: 18, fontWeight: '900' }, shopIntroText: { color: C.muted, fontSize: 11, marginTop: 5 },
  boardSkinCard: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: C.panel, borderRadius: 18, padding: 12, marginBottom: 12, borderWidth: 1, borderColor: '#345342', minHeight: 104 },
  boardSkinSelected: { borderColor: C.gold, backgroundColor: '#17291E' },
  boardSkinPreview: { width: 76, height: 76, borderRadius: 12, borderWidth: 2, padding: 5, flexDirection: 'row', flexWrap: 'wrap', gap: 3, alignContent: 'space-between', justifyContent: 'space-between' },
  boardSkinBlock: { width: 28, height: 28, borderRadius: 5 },
  boardSkinCenter: { position: 'absolute', left: 25, top: 25, width: 22, height: 22, borderRadius: 6, alignItems: 'center', justifyContent: 'center' },
  boardSkinName: { color: C.cream, fontSize: 13, fontWeight: '900', letterSpacing: 1 },
  boardSkinDescription: { color: C.muted, fontSize: 10, marginTop: 5, lineHeight: 15 },
  boardSkinCheck: { color: C.gold, fontSize: 25, fontWeight: '900', paddingHorizontal: 5 },
  shopGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10 }, shopItem: { width: '48%', backgroundColor: C.panel, borderRadius: 15, borderWidth: 1, borderColor: '#345342', padding: 12, alignItems: 'center' }, shopEmoji: { fontSize: 39, marginVertical: 5 }, shopName: { color: C.cream, fontWeight: '800', fontSize: 12 }, shopPrice: { color: C.gold, fontSize: 10, fontWeight: '900', marginTop: 6 }, shopButton: { backgroundColor: C.green, borderRadius: 9, paddingVertical: 9, width: '100%', alignItems: 'center', marginTop: 9 }, shopOwned: { backgroundColor: C.panel2, borderWidth: 1, borderColor: '#45634F' }, shopButtonText: { color: C.bg, fontSize: 10, fontWeight: '900' }, shopOwnedText: { color: C.gold },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 13, backgroundColor: '#10291D', borderRadius: 20, padding: 17, marginBottom: 20, borderWidth: 1, borderColor: '#315B40', elevation: 3 }, 
  profileCardAvatar: { fontSize: 32, width: 48, textAlign: 'center' },
  profileHero: { alignItems: 'center', backgroundColor: C.panel, borderRadius: 20, padding: 22, marginBottom: 22, borderWidth: 1, borderColor: '#244B36' },
  profileAvatar: { fontSize: 62 }, profileHeading: { color: C.cream, fontSize: 22, fontWeight: '900', marginTop: 8 }, profileCaption: { color: C.muted, fontSize: 12, marginTop: 4 },
  fieldLabel: { color: C.muted, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 8, marginTop: 7 },
  nameInput: { backgroundColor: C.panel, color: C.cream, borderWidth: 1, borderColor: '#345342', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 13, marginBottom: 15 },
  avatarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9, marginBottom: 20 },
  avatarChoice: { width: '17%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.panel, borderRadius: 13, borderWidth: 1, borderColor: '#345342' },
  avatarSelected: { borderColor: C.gold, backgroundColor: '#3B3420' }, avatarChoiceText: { fontSize: 25 },
  statNum: { color: C.cream, fontSize: 22, fontWeight: '900', textAlign: 'center' }, statLabel: { color: C.muted, fontSize: 10, marginTop: 3 },
  langRow: { flexDirection: 'row', gap: 9 }, langButton: { flex: 1, borderRadius: 12, borderWidth: 1, borderColor: '#345342', padding: 13, alignItems: 'center' }, langActive: { backgroundColor: C.gold, borderColor: C.gold }, langText: { color: C.cream, fontWeight: '800', fontSize: 12 },
  footer: { color: '#62796B', fontSize: 9, textAlign: 'center', marginTop: 25, letterSpacing: 1 },
  gameHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18, paddingVertical: 5 },  back: { color: C.green, fontWeight: '800' }, round: { color: C.muted, fontWeight: '800' },
  players: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 }, playerPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: '#274232', borderRadius: 20, paddingVertical: 7, paddingHorizontal: 10 }, dot: { width: 9, height: 9, borderRadius: 5 }, playerText: { color: C.cream, fontSize: 11, fontWeight: '800' },
  boardGrid: { width: '100%', aspectRatio: 1, backgroundColor: '#FFFFFF', padding: 3, borderRadius: 20, overflow: 'hidden', borderWidth: 2, borderColor: '#D8DDE0', elevation: 10, shadowColor: '#000000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } }, 
  gridRow: { flex: 1, flexDirection: 'row' },
  gridCell: { flex: 1, borderWidth: 0.55, borderColor: '#52616A', alignItems: 'center', justifyContent: 'center' },
  gridTokens: { width: '100%', height: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 1 },
  gridPawn: { width: '78%', height: '78%', borderRadius: 20, borderWidth: 1 },
  centerMark: { fontSize: 7 },
  homePawns: { width: '76%', aspectRatio: 1, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'center', justifyContent: 'center', gap: 8, padding: 7, borderRadius: 13, backgroundColor: 'rgba(0,0,0,0.12)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.28)' },
  pawnDot: { width: 25, height: 25, borderRadius: 13, alignItems: 'center', justifyContent: 'center', elevation: 2 },
  homeCount: { color: '#FFFFFF', fontSize: 9, fontWeight: '900', letterSpacing: 0.3 }, boardRow: { flex: 1, flexDirection: 'row' }, tile: { flex: 2, borderRadius: 6, alignItems: 'center', justifyContent: 'center', gap: 13, margin: 2 }, homeEmoji: { color: '#FFFFFF', fontSize: 25, fontWeight: '900' }, trackVertical: { flex: 1, justifyContent: 'space-around', alignItems: 'stretch' }, trackCell: { flex: 1, backgroundColor: '#FFFFFF', borderWidth: 0.5, borderColor: '#D4D4D4', margin: 1 }, boardMiddle: { flex: 1, flexDirection: 'row' }, trackHorizontal: { flex: 2, flexDirection: 'column', justifyContent: 'space-around' }, centerStar: { flex: 2, backgroundColor: '#E8E2D1', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#C6BFAF' }, star: { fontSize: 35, color: C.gold }, centerText: { color: '#25372C', fontWeight: '900', letterSpacing: 2, fontSize: 11 },
  pawnPanel: { backgroundColor: C.panel, borderRadius: 16, padding: 14, marginTop: 12 }, pawnTitle: { color: C.gold, fontSize: 11, fontWeight: '900', letterSpacing: 1, marginBottom: 10 }, pawnRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, pawnButton: { borderWidth: 1, borderRadius: 12, padding: 11, minWidth: '47%', backgroundColor: C.panel2 }, pawnButtonText: { fontWeight: '900', fontSize: 12 }, pawnProgress: { color: C.muted, fontSize: 10, marginTop: 4 }, secondary: { backgroundColor: C.panel2, borderRadius: 14, padding: 16, marginTop: 12, alignItems: 'center' }, secondaryText: { color: C.gold, fontWeight: '900' }, scorePanel: { backgroundColor: C.panel, borderRadius: 15, padding: 13, marginTop: 14 }, scoreRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 5, gap: 9 }, scoreName: { color: C.cream, flex: 1, fontSize: 12 }, scoreValue: { color: C.muted, fontSize: 11 },
  lanesPanel: { backgroundColor: C.panel, borderRadius: 15, padding: 13, marginTop: 12 },
  lanesTitle: { color: C.gold, fontSize: 10, fontWeight: '900', letterSpacing: 1, marginBottom: 8 },
  laneRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5 },
  laneName: { color: C.cream, width: 22, fontSize: 10, fontWeight: '800' },
  laneTrack: { flex: 1, flexDirection: 'row', gap: 4 },
  laneCell: { flex: 1, height: 9, borderRadius: 4 },
  laneCount: { color: C.muted, width: 24, textAlign: 'right', fontSize: 10, fontWeight: '800' },
  dicePanel: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#153322', padding: 17, borderRadius: 21, marginTop: 18, marginBottom: 7, borderWidth: 1, borderColor: '#315B40', elevation: 4 },  turnLabel: { color: C.muted, fontSize: 9, fontWeight: '900', letterSpacing: 1 }, turnName: { color: C.cream, fontSize: 16, fontWeight: '900', marginTop: 4 }, die: { width: 62, height: 62, backgroundColor: C.cream, borderRadius: 18, alignItems: 'center', justifyContent: 'center', elevation: 5, shadowColor: '#000000', shadowOpacity: 0.22, shadowRadius: 7, shadowOffset: { width: 0, height: 3 } },  dieText: { fontSize: 39, color: '#15251B' }, note: { color: C.muted, fontSize: 11, lineHeight: 17, textAlign: 'center', marginTop: 14 }
});