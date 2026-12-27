/**
 * Development page for judging the ball by eye. It is not part of the game: only
 * `npm run dev` and test builds contain it.
 */
import { SURFACES, type SurfaceName } from '@pk/core';
import Phaser from 'phaser';
import { pixelScale } from '../src/pixel-scale.ts';
import './lab.css';
import { LabScene } from './LabScene.ts';
import { scenarios, type Scenario } from './scenarios.ts';

function element(id: string): HTMLElement {
  const found = document.getElementById(id);
  if (!found) throw new Error(`missing #${id}`);
  return found;
}

const pitch = element('pitch');
const readout = element('readout');
const controls = element('controls');
/** The lab draws at one canvas pixel per logical pixel. */
const size = () => {
  const { width, height, zoom, density } = pixelScale(
    pitch.clientWidth,
    pitch.clientHeight,
    devicePixelRatio,
  );
  return {
    width: Math.ceil(width / density),
    height: Math.ceil(height / density),
    zoom: zoom * density,
  };
};

const scene = new LabScene();
const query = new URLSearchParams(location.search);
scene.scenario = scenarios.find(({ id }) => id === query.get('shot')) ?? scene.scenario;
if (query.has('at')) scene.freezeAt = Number(query.get('at'));

scene.onReadout = ({ scenario, surface, seconds, speed, height, events }) => {
  readout.textContent =
    `${scenario} · ${surface} · ${events.join(' ') || 'in play'}\n` +
    `${seconds.toFixed(2)} s   ${speed.toFixed(1)} m/s   height ${height.toFixed(2)} m`;
};

function addButton(label: string, action: (button: HTMLButtonElement) => void): void {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  button.addEventListener('click', () => action(button));
  controls.append(button);
}

function after<T>(items: readonly T[], current: T): T {
  return items[(items.indexOf(current) + 1) % items.length] as T;
}

function play(scenario: Scenario): void {
  scene.scenario = scenario;
  scene.freezeAt = Infinity;
  scene.restart();
}

addButton('Next', () => play(after(scenarios, scene.scenario)));
addButton('Again', () => play(scene.scenario));
addButton('Pitch', () => {
  scene.surface = after(Object.keys(SURFACES) as SurfaceName[], scene.surface);
  play(scene.scenario);
});
addButton('Slow', (button) => {
  scene.timeScale = scene.timeScale === 1 ? 0.2 : 1;
  button.textContent = scene.timeScale === 1 ? 'Slow' : 'Normal';
});

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: pitch,
  backgroundColor: '#2f6b3c',
  banner: false,
  pixelArt: true,
  audio: { noAudio: true },
  scale: { mode: Phaser.Scale.NONE, ...size() },
  scene,
});

new ResizeObserver(() => {
  const next = size();
  if (next.zoom !== game.scale.zoom) game.scale.setZoom(next.zoom);
  if (next.width !== game.scale.width || next.height !== game.scale.height) {
    game.scale.resize(next.width, next.height);
  }
}).observe(pitch);
