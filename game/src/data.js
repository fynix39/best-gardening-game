// Sage & Sprout — Willowbrook Garden: game data.
// Every crop, season, weather pattern, mission, upgrade and line of dialogue
// lives here as plain data, so the simulation and the renderer never hard-code it.

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'];

export const SEASON_INFO = {
  spring: { name: 'Spring', color: '#7fb069', sky: '#bfe3c0', blurb: 'Soft rain wakes the beds.' },
  summer: { name: 'Summer', color: '#e9a13b', sky: '#ffe9a8', blurb: 'Long sun, thirsty soil.' },
  autumn: { name: 'Autumn', color: '#c96f3f', sky: '#f2c9a0', blurb: 'Crisp air, fat pumpkins.' },
  winter: { name: 'Winter', color: '#7fa8c9', sky: '#d7e6f2', blurb: 'The beds rest under snow.' },
};

export const DAYS_PER_SEASON = 7;

// Weather rolled once per day from the seeded RNG. `moisture` is added to every
// plot at dawn; `growth` multiplies the day's growth points.
export const WEATHER = {
  sunny:    { name: 'Sunny',    icon: '☀', moisture: 0,  growth: 1.0 },
  cloudy:   { name: 'Cloudy',   icon: '☁', moisture: 5,  growth: 1.0 },
  rain:     { name: 'Rain',     icon: '☂', moisture: 60, growth: 1.0 },
  heatwave: { name: 'Heatwave', icon: '♨', moisture: -20, growth: 1.1 },
  storm:    { name: 'Storm',    icon: '⚡', moisture: 70, growth: 0.9 },
  snow:     { name: 'Snow',     icon: '❄', moisture: 20, growth: 0.0 },
};

// Chance table per season: [weather, weight] pairs.
export const WEATHER_TABLE = {
  spring: [['sunny', 30], ['cloudy', 25], ['rain', 35], ['storm', 10]],
  summer: [['sunny', 55], ['cloudy', 20], ['rain', 15], ['heatwave', 10]],
  autumn: [['sunny', 30], ['cloudy', 25], ['rain', 35], ['storm', 10]],
  winter: [['snow', 45], ['cloudy', 35], ['sunny', 20]],
};

// Crops. `days` is growth points to maturity (one point per watered day, scaled
// by the season factor). `seasons` holds the growth factor per season: 0 means
// the crop will not grow at all in that season, 2 means a double harvest.
export const CROPS = {
  radish: {
    name: 'Radish', days: 2, seedPrice: 4, sellPrice: 9, waterNeed: 30,
    seasons: { spring: 1.5, summer: 1, autumn: 1, winter: 0 },
    color: '#d94f4f', leaf: '#4e9b47',
    desc: 'Quick and peppery. Loves a spring bed.',
  },
  lettuce: {
    name: 'Lettuce', days: 3, seedPrice: 6, sellPrice: 13, waterNeed: 40,
    seasons: { spring: 1.5, summer: 1, autumn: 1.5, winter: 0 },
    color: '#8fce6e', leaf: '#5da24a',
    desc: 'Crisp leaves. Happy in cool weather.',
  },
  carrot: {
    name: 'Carrot', days: 4, seedPrice: 8, sellPrice: 18, waterNeed: 35,
    seasons: { spring: 1, summer: 1, autumn: 1.5, winter: 0.5 },
    color: '#e8862e', leaf: '#4e9b47',
    desc: 'Patient and sweet. Even pokes through winter.',
  },
  tomato: {
    name: 'Tomato', days: 5, seedPrice: 12, sellPrice: 26, waterNeed: 50,
    seasons: { spring: 0.5, summer: 2, autumn: 0.5, winter: 0 },
    color: '#e23b2e', leaf: '#3f7d3a',
    desc: 'Sun-hungry. Summer doubles the harvest.',
  },
  pumpkin: {
    name: 'Pumpkin', days: 7, seedPrice: 16, sellPrice: 44, waterNeed: 45,
    seasons: { spring: 0.5, summer: 1, autumn: 2, winter: 0 },
    color: '#e8821e', leaf: '#4e7d3a',
    desc: 'Slow, heavy, glorious. Autumn is its season.',
  },
  strawberry: {
    name: 'Strawberry', days: 4, seedPrice: 14, sellPrice: 30, waterNeed: 45,
    seasons: { spring: 2, summer: 1, autumn: 0.5, winter: 0 },
    color: '#e83e6b', leaf: '#3f8f46',
    desc: 'Sweet spring berries. A festival favourite.',
    locked: true, unlockMission: 'm5',
  },
  sunflower: {
    name: 'Sunflower', days: 6, seedPrice: 18, sellPrice: 38, waterNeed: 40,
    seasons: { spring: 1, summer: 2, autumn: 1, winter: 0 },
    color: '#f2c14e', leaf: '#4e7d3a',
    desc: 'Tall and golden. Its bees hurry the neighbours along.',
    locked: true, unlockMission: 'm8', beeBonus: true,
  },
};

export const CROP_IDS = Object.keys(CROPS);

// Upgrades sold at the garden shop. Each one changes the rules, not just a number.
export const UPGRADES = {
  brassCan: {
    name: 'Brass Watering Can', price: 80,
    desc: 'Waters a plot and its neighbours in one pour.',
  },
  compost: {
    name: 'Compost Bin', price: 120,
    desc: 'Rich soil: crops grow 25% faster, every day.',
  },
  greenhouse: {
    name: 'Little Greenhouse', price: 200,
    desc: 'One bed keeps growing through winter.',
  },
  fourthBed: {
    name: 'Fourth Bed', price: 150,
    desc: 'Mrs. Marigold clears the old herb bed for you.',
  },
};

// Mrs. Marigold's contracts and Chef Basil's orders. `target` is checked by the
// simulation; `reward` pays out on completion (coins, or an unlock).
export const MISSIONS = [
  {
    id: 'm1', giver: 'Marigold', title: 'First Furrows',
    desc: 'Plant 4 radishes. Quick crop, quick lesson.',
    target: { kind: 'planted', crop: 'radish', count: 4 },
    reward: { coins: 25 },
  },
  {
    id: 'm2', giver: 'Marigold', title: 'Six Baskets',
    desc: 'Harvest any 6 crops.',
    target: { kind: 'harvested', count: 6 },
    reward: { coins: 30 },
  },
  {
    id: 'm3', giver: 'Marigold', title: 'A Hundred Coins',
    desc: 'Earn 100 coins in total from selling harvests.',
    target: { kind: 'earned', count: 100 },
    reward: { coins: 40 },
  },
  {
    id: 'm4', giver: 'Marigold', title: 'Summer Gold',
    desc: 'Harvest a tomato grown in summer (double yield!).',
    target: { kind: 'seasonHarvest', crop: 'tomato', season: 'summer', count: 1 },
    reward: { coins: 50 },
  },
  {
    id: 'm5', giver: 'Marigold', title: 'Berry Promise',
    desc: 'Sell 8 lettuces to the village stall.',
    target: { kind: 'sold', crop: 'lettuce', count: 8 },
    reward: { coins: 60, unlock: 'strawberry' },
  },
  {
    id: 'm6', giver: 'Marigold', title: 'Pumpkin Season',
    desc: 'Harvest 3 pumpkins in autumn.',
    target: { kind: 'seasonHarvest', crop: 'pumpkin', season: 'autumn', count: 3 },
    reward: { coins: 80 },
  },
  {
    id: 'm7', giver: 'Basil', title: "Chef Basil's Order",
    desc: 'Deliver 5 lettuces and 3 carrots in a single day.',
    target: { kind: 'dailyBasket', needs: { lettuce: 5, carrot: 3 } },
    reward: { coins: 120, unlock: 'sunflower' },
  },
  {
    id: 'm8', giver: 'Basil', title: 'Golden Table',
    desc: 'Harvest 4 sunflowers for the chef\'s golden table.',
    target: { kind: 'harvested', crop: 'sunflower', count: 4 },
    reward: { coins: 100 },
  },
  {
    id: 'm9', giver: 'Marigold', title: 'Full Coffers',
    desc: 'Hold 500 coins at once.',
    target: { kind: 'banked', count: 500 },
    reward: { coins: 100 },
  },
  {
    id: 'm10', giver: 'Festival', title: 'Harvest Festival',
    desc: 'Harvest 12 crops in a single season.',
    target: { kind: 'seasonTotal', count: 12 },
    reward: { coins: 200 },
  },
];

// Neighbour barks: Mrs. Marigold greets the player differently as the garden grows.
export const MARIGOLD_BARKS = [
  'Morning, sprout! The beds are waiting.',
  'Water before noon, or the sun drinks it first.',
  'A dry bed grows nothing but weeds, dear.',
  'Plant for the season, not for the wish.',
  'Your grandmother would be proud of this soil.',
];

export const BASIL_BARKS = [
  'My kitchen needs the freshest greens in Willowbrook!',
  'A tomato in summer? Worth its weight in gold.',
  'Bring me colour, gardener. Colour sells.',
];

export const TIPS = [
  'Click a seed packet, then click an empty plot to plant.',
  'Dry soil (pale brown) stalls growth — water it!',
  'Rain waters every bed for free. Watch the forecast.',
  'Crops grow twice as fast in their favourite season.',
  'Sell harvests at the stall, then buy better seeds.',
  'Press 1-7 to pick a seed, W for the can, H to harvest.',
];
