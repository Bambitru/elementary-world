// Для тех, кто прошёл игру: лишние материалы FUN-режима с ценой (не больше двух на этап, каждым этап проходится, это проверяет робот) и где бывает фантомная звезда за проход без толчков
export const EXTRA = {
  pit: { fun: { lava: 12, stone: 40 } },
  rubble: { ghost: true },
  well: { fun: { oil: 8 }, ghost: true },
  plate: { fun: { iron: 120 }, ghost: true },
  domino: { fun: { wind: 60, stone: 120 } },
  dam: { fun: { water: 10 } },
  vessels: { fun: { oil: 20, sand: 27 }, ghost: true },
  tower: { fun: { hammer: 25 }, ghost: true },
  mill: { fun: { wind: 45, oil: 32 } },
  magnet: { fun: { stone: 120, water: 50 } },
  dune: { fun: { hand: 110 } },
  gale: { fun: { stone: 110 } },
  updraft: { fun: { sand: 26, oil: 22 }, ghost: true },
  lake: { fun: { ice: 20, stone: 16 }, ghost: true },
  drain: { fun: { hammer: 26 } }
};
