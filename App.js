// App.js — Expo 54 starter with a built-in first game: Snake (no extra libs except AsyncStorage)
// Run: npx create-expo-app 101in1 --template blank
// cd 101in1 && npx expo install expo-status-bar
// npm i @react-native-async-storage/async-storage

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { SafeAreaView, View, Text, TouchableOpacity, StyleSheet, Dimensions, PanResponder } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { StatusBar } from 'expo-status-bar';

// -----------------------------
// Basic App Shell with simple in-app router
// -----------------------------
export default function App() {
  const [screen, setScreen] = useState('menu'); // 'menu' | 'snake'
  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      {screen === 'menu' ? <MainMenu onStartSnake={() => setScreen('snake')} /> : null}
      {screen === 'snake' ? <Snake onBack={() => setScreen('menu')} /> : null}
    </SafeAreaView>
  );
}

function MainMenu({ onStartSnake }) {
  return (
    <View style={styles.menuWrap}>
      <Text style={styles.title}>101-in-1 (Expo)</Text>
      <Text style={styles.subtitle}>Phase 1: one game fully in-app</Text>
      <View style={{ height: 12 }} />
      <MenuButton label="▶ Snake (Classic)" onPress={onStartSnake} />
      <View style={{ height: 8 }} />
      <MenuButton label="Coming soon…" disabled onPress={() => {}} />
      <View style={{ flex: 1 }} />
      <Text style={styles.footer}>v0.1 • SDK 54 • No extra engines, clean RN Views</Text>
    </View>
  );
}

function MenuButton({ label, onPress, disabled }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={[styles.btn, disabled && { opacity: 0.4 }]}
    >
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}

// -----------------------------
// Snake Game (grid rendered as plain Views)
// -----------------------------
const COLS = 20;
const ROWS = 28; // tall portrait board
const TICK_MS_START = 140;
const TICK_MS_MIN = 70;
const SPEEDUP_EVERY = 4; // apples

function Snake({ onBack }) {
  // layout calc
  const { width, height } = Dimensions.get('window');
  const boardPad = 16;
  const boardWidth = Math.min(width - boardPad * 2, 420);
  const cell = Math.floor(boardWidth / COLS);
  const boardHeight = cell * ROWS;

  // game state
  const [running, setRunning] = useState(true);
  const [tickMs, setTickMs] = useState(TICK_MS_START);
  const [score, setScore] = useState(0);
  const [high, setHigh] = useState(0);
  const [dir, setDir] = useState('right'); // 'up'|'down'|'left'|'right'
  const [appleCount, setAppleCount] = useState(0);
  const [gameOver, setGameOver] = useState(false);

  const snakeRef = useRef([{ x: 4, y: 14 }, { x: 3, y: 14 }, { x: 2, y: 14 }]);
  const appleRef = useRef(randEmptyCell(snakeRef.current));
  const loopRef = useRef(null);
  const lastDirRef = useRef(dir);

  // high score load
  useEffect(() => {
    (async () => {
      try {
        const v = await AsyncStorage.getItem('snake_high');
        if (v) setHigh(parseInt(v, 10));
      } catch (e) {}
    })();
  }, []);

  // gesture handling (swipe)
  const responder = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) + Math.abs(g.dy) > 12,
    onPanResponderMove: (_, g) => {
      if (!running || gameOver) return;
      const adx = Math.abs(g.dx), ady = Math.abs(g.dy);
      if (adx > ady) {
        // horizontal
        if (g.dx > 0 && lastDirRef.current !== 'left') setDir('right');
        else if (g.dx < 0 && lastDirRef.current !== 'right') setDir('left');
      } else {
        // vertical
        if (g.dy > 0 && lastDirRef.current !== 'up') setDir('down');
        else if (g.dy < 0 && lastDirRef.current !== 'down') setDir('up');
      }
    },
  }), [running, gameOver]);

  // main loop
  const step = useCallback(() => {
    const snake = snakeRef.current;
    const head = snake[0];
    const next = move(head, lastDirRef.current = dir);

    // wall hit
    if (next.x < 0 || next.x >= COLS || next.y < 0 || next.y >= ROWS) {
      return endGame();
    }
    // self hit
    if (snake.some((s, i) => i && s.x === next.x && s.y === next.y)) {
      return endGame();
    }

    const newSnake = [next, ...snake];
    if (next.x === appleRef.current.x && next.y === appleRef.current.y) {
      // eat apple
      setScore((s) => s + 10);
      setAppleCount((c) => {
        const nc = c + 1;
        if (nc % SPEEDUP_EVERY === 0) {
          setTickMs((ms) => Math.max(TICK_MS_MIN, ms - 10));
        }
        return nc;
      });
      appleRef.current = randEmptyCell(newSnake);
    } else {
      newSnake.pop();
    }
    snakeRef.current = newSnake;
  }, [dir]);

  const endGame = useCallback(() => {
    setRunning(false);
    setGameOver(true);
    setHigh((h) => {
      const nh = Math.max(h, score);
      AsyncStorage.setItem('snake_high', String(nh)).catch(() => {});
      return nh;
    });
  }, [score]);

  // setup/teardown loop depending on running & tickMs
  useEffect(() => {
    if (!running || gameOver) return;
    loopRef.current && clearInterval(loopRef.current);
    loopRef.current = setInterval(step, tickMs);
    return () => loopRef.current && clearInterval(loopRef.current);
  }, [running, tickMs, gameOver, step]);

  const reset = () => {
    snakeRef.current = [{ x: 4, y: 14 }, { x: 3, y: 14 }, { x: 2, y: 14 }];
    appleRef.current = randEmptyCell(snakeRef.current);
    setScore(0);
    setAppleCount(0);
    setGameOver(false);
    setTickMs(TICK_MS_START);
    setDir('right');
    setRunning(true);
  };

  return (
    <View style={styles.gameWrap}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.topBtn}><Text style={styles.topBtnText}>← Menu</Text></TouchableOpacity>
        <Text style={styles.topScore}>Score {score} • Best {high}</Text>
        <TouchableOpacity onPress={() => setRunning((r) => !r)} style={styles.topBtn}>
          <Text style={styles.topBtnText}>{running ? 'Pause' : 'Resume'}</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.board, { width: cell * COLS, height: boardHeight }]} {...responder.panHandlers}>
        {/* Grid background (optional subtle) */}
        {Array.from({ length: ROWS }).map((_, y) => (
          <View key={y} style={{ flexDirection: 'row' }}>
            {Array.from({ length: COLS }).map((__, x) => (
              <View key={x} style={[styles.cell, { width: cell, height: cell, backgroundColor: ((x+y)%2===0?'#0f1320':'#101425') }]} />
            ))}
          </View>
        ))}

        {/* Apple */}
        <View style={[styles.apple, { left: appleRef.current.x * cell, top: appleRef.current.y * cell, width: cell, height: cell, borderRadius: cell/4 }]} />

        {/* Snake */}
        {snakeRef.current.map((s, i) => (
          <View key={i} style={[styles.snake, { left: s.x * cell, top: s.y * cell, width: cell, height: cell, borderRadius: 4, opacity: i===0?1:0.9 }]} />
        ))}

        {/* Overlay */}
        {(!running || gameOver) && (
          <View style={styles.overlay} pointerEvents="box-none">
            {gameOver ? (
              <Text style={styles.overlayText}>Game Over</Text>
            ) : (
              <Text style={styles.overlayText}>Paused</Text>
            )}
            <TouchableOpacity onPress={gameOver ? reset : () => setRunning(true)} style={styles.overlayBtn}>
              <Text style={styles.overlayBtnText}>{gameOver ? 'Restart' : 'Resume'}</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* On-screen controls (for accessibility / non-swipe users) */}
      <View style={styles.dpadRow}>
        <View style={{ width: 64 }} />
        <DPadBtn label="↑" onPress={() => lastDirRef.current !== 'down' && setDir('up')} />
        <View style={{ width: 64 }} />
      </View>
      <View style={styles.dpadRow}>
        <DPadBtn label="←" onPress={() => lastDirRef.current !== 'right' && setDir('left')} />
        <DPadBtn label="●" onPress={() => setRunning((r)=>!r)} />
        <DPadBtn label="→" onPress={() => lastDirRef.current !== 'left' && setDir('right')} />
      </View>
      <View style={styles.dpadRow}>
        <View style={{ width: 64 }} />
        <DPadBtn label="↓" onPress={() => lastDirRef.current !== 'up' && setDir('down')} />
        <View style={{ width: 64 }} />
      </View>

      <Text style={styles.hint}>Swipe to steer • ● to pause • Apples speed up the snake</Text>
    </View>
  );
}

function DPadBtn({ label, onPress }) {
  return (
    <TouchableOpacity onPress={onPress} style={styles.dpadBtn} accessibilityRole="button">
      <Text style={styles.dpadText}>{label}</Text>
    </TouchableOpacity>
  );
}

// -----------------------------
// Helpers
// -----------------------------
function move(head, dir) {
  switch (dir) {
    case 'up': return { x: head.x, y: head.y - 1 };
    case 'down': return { x: head.x, y: head.y + 1 };
    case 'left': return { x: head.x - 1, y: head.y };
    case 'right': return { x: head.x + 1, y: head.y };
  }
}

function randEmptyCell(snake) {
  // naive retry; board is big enough
  while (true) {
    const x = Math.floor(Math.random() * COLS);
    const y = Math.floor(Math.random() * ROWS);
    if (!snake.some(s => s.x === x && s.y === y)) return { x, y };
  }
}

// -----------------------------
// Styles
// -----------------------------
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0b0f1a' },
  menuWrap: { flex: 1, padding: 16, gap: 8 },
  title: { color: '#eaf2ff', fontSize: 24, fontWeight: '700' },
  subtitle: { color: '#9fb3d9' },
  footer: { color: '#5f7599', fontSize: 12, marginTop: 12 },
  btn: { backgroundColor: '#172038', paddingVertical: 14, paddingHorizontal: 16, borderRadius: 12, borderWidth: 1, borderColor: '#243257' },
  btnText: { color: '#eaf2ff', textAlign: 'center', fontWeight: '600' },

  gameWrap: { flex: 1, alignItems: 'center', paddingTop: 8 },
  topBar: { height: 40, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12 },
  topBtn: { paddingVertical: 6, paddingHorizontal: 10, backgroundColor: '#16223b', borderRadius: 8, borderWidth: 1, borderColor: '#23345b' },
  topBtnText: { color: '#dbe7ff', fontWeight: '600' },
  topScore: { color: '#bcd0ff', fontWeight: '700' },

  board: { position: 'relative', overflow: 'hidden', borderRadius: 14, borderWidth: 1, borderColor: '#223156', backgroundColor: '#0d1222' },
  cell: { opacity: 0.5 },
  snake: { position: 'absolute', backgroundColor: '#6ee7a3', borderWidth: 1, borderColor: '#3cae73' },
  apple: { position: 'absolute', backgroundColor: '#ff6b6b', borderWidth: 1, borderColor: '#c44a4a' },

  overlay: { position: 'absolute', left: 0, top: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(5,8,15,0.55)' },
  overlayText: { color: '#ffffff', fontSize: 24, fontWeight: '800', marginBottom: 12 },
  overlayBtn: { backgroundColor: '#1a2746', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1, borderColor: '#2b3f6b' },
  overlayBtnText: { color: '#eaf2ff', fontSize: 16, fontWeight: '700' },

  dpadRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12, marginTop: 10 },
  dpadBtn: { width: 64, height: 44, borderRadius: 10, backgroundColor: '#131c33', borderWidth: 1, borderColor: '#223156', alignItems: 'center', justifyContent: 'center' },
  dpadText: { color: '#dbe7ff', fontSize: 18, fontWeight: '800' },

  hint: { color: '#6d86b8', marginTop: 8 }
});
