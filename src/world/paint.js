// Краски для больших построек: каждый вид блока это цвет и рисунок. Новый вид это одна строка.
// style: plain гладкий, noise крапчатый, brick кладка, tile чешуя крыши, plank доски, log брёвна, slab плиты, lines полосы, metal с блеском, glow светится, leaf листва, water вода, ice лёд, sand песок, rock скала, east west south north светящиеся стрелки в свою сторону, target светящиеся квадраты, cable медный провод, bolt батарея с молнией, coil приёмник тока
export const FIRST = 20; // меньшие номера заняты блоками обычных этапов
const LIST = {
  TRAVERTINE: ['#efe4cd', 'slab'], PLASTER: ['#f4efe4', 'plain'], CREAM: ['#e6d3ad', 'plain'], BRICK: ['#a9452f', 'brick'], MAROON: ['#7c2b22', 'brick'], ROOF: ['#3d6b57', 'tile'], GREEN: ['#2f9e5b', 'tile'], EMERALD: ['#1f7a4c', 'plain'],
  BLUE: ['#2f62b5', 'tile'], SKY: ['#5fb0e6', 'plain'], YELLOW: ['#f0bf38', 'plain'], ORANGE: ['#e5792b', 'plain'], RED: ['#c93a2c', 'plain'], WHITE: ['#ffffff', 'plain'], GOLD: ['#f0b83c', 'metal'], SILVER: ['#c9d2dc', 'metal'],
  CONCRETE: ['#b9bcc2', 'slab'], DARK: ['#4a4f5a', 'slab'], BLACK: ['#23262d', 'plain'], SEAT: ['#2f8558', 'lines'], SCREEN: ['#39d98a', 'glow'], LAMP: ['#ffdf9a', 'glow'], STAR: ['#ff4030', 'glow'], WINDOW: ['#36506e', 'metal'],
  LOG: ['#8d7a66', 'log'], SHINGLE: ['#a39c94', 'tile'], WOOD: ['#b98a55', 'plank'], TIMBER: ['#6d4a30', 'plank'], PATH: ['#e3d9c5', 'slab'], PAVING: ['#6f6a68', 'brick'], TURF: ['#4aa23f', 'lines'], HEDGE: ['#2f6b33', 'leaf'],
  LAVENDER: ['#8f6fd0', 'leaf'], SUNFLOWER: ['#f2b01e', 'leaf'], CHERRY: ['#f3a3c4', 'leaf'], PINE: ['#245a3a', 'leaf'], BIRCH: ['#eceae4', 'noise'], FOLIAGE: ['#5aa348', 'leaf'], WATER: ['#2c7fc0', 'water'], LAKEICE: ['#3f97c8', 'ice'],
  ROCK: ['#7d7f88', 'rock'], BASALT: ['#3e3a42', 'rock'], MOSS: ['#7c9a4a', 'noise'], GEYSERITE: ['#d9a95a', 'noise'], GRAVEL: ['#e7e2d4', 'lines'], VERMILION: ['#c8402a', 'plain'], TILEBLUE: ['#3d5f8f', 'tile'], GRATE: ['#30343c', 'metal'], DIAL: ['#20242c', 'plain'], FIRN: ['#eef5fc', 'noise'], CLAY: ['#a86a3f', 'noise'], TAIGA: ['#3f7f3d', 'noise'], STEPPE: ['#b9b55a', 'noise'], ROAD: ['#50535b', 'noise'], MAGMAROCK: ['#ff7a1a', 'glow'], PITCH: ['#37872f', 'lines'],
  MUD: ['#3f3322', 'noise'], BRAMBLE: ['#6a3358', 'leaf'], LUNAR: ['#b4b6c2', 'noise'], LUNARROCK: ['#7f8290', 'rock'], CRUMBLE: ['#b98a63', 'slab'], VENT: ['#f3ead2', 'noise'], PORT: ['#66e0ff', 'glow'], BARS: ['#8b93a5', 'metal'],
  LOCK1: ['#c9803c', 'metal'], LOCK2: ['#ffc63a', 'metal'], LOCK3: ['#22b86e', 'metal'], LOCK4: ['#3a7bf0', 'metal'], LOCK5: ['#e0345a', 'metal'], LOCK6: ['#8d7bff', 'glow'], REED: ['#6f8f3a', 'leaf'], SPORE: ['#d85a8a', 'noise'], BOG: ['#56703a', 'noise'],
  SWIFTE: ['#2fd6c4', 'east'], SWIFTW: ['#2fd6c4', 'west'], SWIFTS: ['#2fd6c4', 'south'], SWIFTN: ['#2fd6c4', 'north'], SPRING: ['#ff9b3d', 'target'],
  WIRE: ['#d0803f', 'cable'], BATTERY: ['#ffcf33', 'bolt'], COIL: ['#8fb7d2', 'coil']
};
export const SHINES = ['glow', 'east', 'west', 'south', 'north', 'target', 'bolt']; // стили, которые светятся сами
export const PAINT = Object.entries(LIST).map(([key, [color, style]], i) => ({ key, color, style, id: FIRST + i }));
export const P = Object.fromEntries(PAINT.map(p => [p.key, p.id]));
