// Game state: one plain object, built fresh by newGame(seed). The renderer and
// the simulation only ever read and write this shape, never hidden globals.

import { CROP_IDS, CROPS, DAYS_PER_SEASON, MISSIONS, SEASONS } from './data.js';

export const BED_ROWS = 2;
export const BED_COLS = 3;
export const START_BEDS = 3;
export const MAX_BEDS = 4;

export function newPlot() {
  return { crop: null, growth: 0, moisture: 55, withered: false };
}

export function newBed() {
  const plots = [];
  for (let i = 0; i < BED_ROWS * BED_COLS; i += 1) plots.push(newPlot());
  return { plots, greenhouse: false };
}

/**
 * A fresh garden. `seed` drives weather, barks and storm rolls; the same seed
 * always grows the same days.
 */
export function newGame(seed) {
  const beds = [];
  for (let i = 0; i < START_BEDS; i += 1) beds.push(newBed());
  const seeds = {};
  const harvest = {};
  for (const id of CROP_IDS) {
    seeds[id] = 0;
    harvest[id] = 0;
  }
  seeds.radish = 6;
  seeds.lettuce = 4;
  seeds.carrot = 2;
  return {
    seed,
    day: 1, // day inside the current season, 1..7
    seasonIndex: 0, // 0 spring, 1 summer, 2 autumn, 3 winter
    seasonCount: 1, // how many seasons have passed in total
    weather: 'sunny',
    forecast: ['sunny', 'cloudy', 'rain'],
    coins: 40,
    seeds,
    harvest,
    beds,
    upgrades: { brassCan: false, compost: false, greenhouse: false, fourthBed: false },
    unlocked: { strawberry: false, sunflower: false },
    missions: MISSIONS.map((m) => ({ id: m.id, done: false, progress: 0 })),
    stats: {
      planted: {}, harvested: {}, sold: {}, earned: 0, seasonCrop: {},
      seasonHarvests: 0, todayBasket: {}, bestBanked: 40,
    },
    log: ['Welcome to Willowbrook Garden!'],
    over: false,
    festivalWon: false,
  };
}

export function seasonOf(game) {
  return SEASONS[game.seasonIndex];
}

export function seasonDayLabel(game) {
  return `Day ${game.day} of ${DAYS_PER_SEASON}`;
}

/** Coins currently held, for the banked-coins mission. */
export function bankedCoins(game) {
  return game.coins;
}

/** A crop is plantable right now: unlocked (or never locked) and in season. */
export function cropPlantable(game, cropId) {
  const crop = CROPS[cropId];
  if (crop.locked && !game.unlocked[cropId]) return false;
  return true;
}

/** Growth factor for a crop in the game's current season (0 = will not grow). */
export function seasonFactor(game, cropId) {
  return CROPS[cropId].seasons[seasonOf(game)] ?? 0;
}

/** Count of plots currently holding a crop at each growth stage 0..3. */
export function growthStageCounts(game) {
  const counts = [0, 0, 0, 0];
  for (const bed of game.beds) {
    for (const plot of bed.plots) {
      if (!plot.crop) continue;
      counts[stageOf(plot)] += 1;
    }
  }
  return counts;
}

/** Growth stage of one plot: 0 seed, 1 sprout, 2 growing, 3 mature. */
export function stageOf(plot) {
  if (!plot.crop) return -1;
  const crop = CROPS[plot.crop];
  const ratio = plot.growth / crop.days;
  if (ratio >= 1) return 3;
  if (ratio >= 0.66) return 2;
  if (ratio >= 0.33) return 1;
  return 0;
}

export function isMature(plot) {
  return plot.crop !== null && stageOf(plot) === 3;
}

/** Total coins the player has ever earned from selling. */
export function totalEarned(game) {
  return game.stats.earned;
}
