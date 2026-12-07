'use strict';

const naturalNotes = ['C4', 'D4', 'E4', 'F4', 'G4', 'A4', 'B4', 'C5'];
const accidentals = new Map([[1, 'C#4'], [2, 'D#4'], [4, 'F#4'], [5, 'G#4'], [6, 'A#4']]);
const inputNotes = new Map([
  ['a', 'C4'], ['w', 'C#4'], ['s', 'D4'], ['e', 'D#4'], ['d', 'E4'],
  ['f', 'F4'], ['t', 'F#4'], ['g', 'G4'], ['y', 'G#4'], ['h', 'A4'],
  ['u', 'A#4'], ['j', 'B4'], ['k', 'C5'],
]);
const chromaticNotes = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const melody = ['C4', 'D4', 'E4', 'G4', 'E4', 'D4', 'C4', 'C4'];
const beatMs = 460;

const keyboard = document.querySelector('#keyboard');
const scorePanel = document.querySelector('#score-panel');
const scoreCanvas = document.querySelector('#score');
const playButton = document.querySelector('#play-melody');
const noteOutput = document.querySelector('#active-note');
const keys = new Map();
const pressed = new Map();
let audioContext;
let melodyTimer = null;
let activeBeat = -1;

function drawScore() {
  if (scorePanel.hidden) return;

  const width = scoreCanvas.clientWidth;
  const height = scoreCanvas.clientHeight;
  const scale = window.devicePixelRatio || 1;
  scoreCanvas.width = Math.round(width * scale);
  scoreCanvas.height = Math.round(height * scale);
  const ctx = scoreCanvas.getContext('2d');
  ctx.scale(scale, scale);

  const gap = Math.min(12, height / 8);
  const bottom = height * 0.68;
  const left = 7;
  const noteStart = Math.max(42, width * 0.115);
  const step = (width - noteStart - 13) / melody.length;
  ctx.lineWidth = 1;
  ctx.strokeStyle = '#79877e';

  for (let line = 0; line < 5; line += 1) {
    const y = bottom - gap * line;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - 7, y);
    ctx.stroke();
  }

  ctx.font = `${gap * 4.9}px "Apple Symbols", "Segoe UI Symbol", serif`;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#24352e';
  ctx.fillText('𝄞', left + 2, bottom - gap * 1.45, noteStart - 12);

  for (const x of [noteStart + step * 4 - 2, width - 7]) {
    ctx.beginPath();
    ctx.moveTo(x, bottom - gap * 4);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }

  melody.forEach((note, index) => {
    const x = noteStart + step * (index + 0.42);
    const y = bottom + gap - naturalNotes.indexOf(note) * gap / 2;
    const highlighted = index === activeBeat;

    if (highlighted) {
      ctx.fillStyle = '#c8e9d9';
      ctx.beginPath();
      ctx.arc(x, y - gap / 2, gap * 1.35, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = highlighted ? '#1c6547' : '#24352e';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = 1.2;
    if (note === 'C4') {
      ctx.beginPath();
      ctx.moveTo(x - gap * 0.73, y);
      ctx.lineTo(x + gap * 0.73, y);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(x, y, gap * 0.53, gap * 0.35, -0.31, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + gap * 0.43, y);
    ctx.lineTo(x + gap * 0.43, y - gap * 2.75);
    ctx.stroke();
  });
}

async function prepareAudio() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  audioContext ??= new Audio();
  if (audioContext.state === 'suspended') await audioContext.resume();
}

function playNote(note, duration = 0.28) {
  if (audioContext?.state === 'running') {
    const pitch = note.slice(0, -1);
    const octave = Number(note.at(-1));
    const midi = (octave + 1) * 12 + chromaticNotes.indexOf(pitch);
    const frequency = 440 * 2 ** ((midi - 69) / 12);
    const now = audioContext.currentTime;
    const tone = audioContext.createOscillator();
    const volume = audioContext.createGain();
    tone.type = 'triangle';
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.001, now);
    volume.gain.exponentialRampToValueAtTime(0.15, now + 0.016);
    volume.gain.exponentialRampToValueAtTime(0.001, now + duration);
    tone.connect(volume);
    volume.connect(audioContext.destination);
    tone.start(now);
    tone.stop(now + duration + 0.02);
  }

  noteOutput.textContent = note.replace('#', '♯');
  const key = keys.get(note);
  key.classList.add('is-active');
  clearTimeout(pressed.get(note));
  pressed.set(note, setTimeout(() => {
    key.classList.remove('is-active');
    pressed.delete(note);
  }, duration * 1000));
}

function previewNote(note) {
  prepareAudio().catch(() => {}).finally(() => playNote(note));
}

function makeKey(note, color, position) {
  const key = document.createElement('button');
  key.type = 'button';
  key.className = `key ${color}`;
  key.setAttribute('aria-label', note.replace('#', ' sharp '));
  key.dataset.note = note;
  if (color === 'white') key.textContent = note;
  if (color === 'black') key.style.setProperty('--position', position / naturalNotes.length);
  key.addEventListener('click', () => previewNote(note));
  keyboard.append(key);
  keys.set(note, key);
}

function stopMelody() {
  clearTimeout(melodyTimer);
  melodyTimer = null;
  activeBeat = -1;
  playButton.textContent = 'Play melody';
  drawScore();
}

function advanceMelody() {
  activeBeat += 1;
  if (activeBeat >= melody.length) {
    stopMelody();
    return;
  }

  playNote(melody[activeBeat], 0.36);
  drawScore();
  melodyTimer = setTimeout(advanceMelody, beatMs);
}

naturalNotes.forEach((note, index) => {
  makeKey(note, 'white');
  const adjacent = accidentals.get(index + 1);
  if (adjacent) makeKey(adjacent, 'black', index + 1);
});

const layoutButtons = document.querySelectorAll('[data-layout]');
layoutButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const isFolded = button.dataset.layout === 'folded';
    if (isFolded) stopMelody();
    scorePanel.hidden = isFolded;
    layoutButtons.forEach((choice) => {
      choice.setAttribute('aria-pressed', String(choice === button));
    });
    drawScore();
  });
});

playButton.addEventListener('click', async () => {
  if (melodyTimer !== null) {
    stopMelody();
    return;
  }
  playButton.disabled = true;
  try {
    await prepareAudio();
  } catch {
    // Keep the visual demo playable when audio is unavailable.
  } finally {
    playButton.disabled = false;
  }
  if (scorePanel.hidden) return;
  playButton.textContent = 'Stop';
  advanceMelody();
});

document.addEventListener('keydown', (event) => {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey) return;
  const note = inputNotes.get(event.key.toLowerCase());
  if (!note) return;
  event.preventDefault();
  previewNote(note);
});

new ResizeObserver(drawScore).observe(scoreCanvas);
drawScore();
