// FUN-режим: чем проходят этап вместо его материалов, с ценой (не больше двух на этап, каждым этап проходится, это проверяет робот). Где бывает фантомная звезда за проход без толчков: ghost в обычном режиме, haunt в FUN-режиме: пройти так можно, но до этого надо додуматься (ghosts.mjs).
// free в обычном режиме и easy в FUN-режиме: толчки и так не нужны или обойтись без них слишком легко, поэтому звезды за это нет (still.mjs). Без пометки: как пройти без толчков, неизвестно, но кто сумеет, звезду получит. Где дают ветер, звезды нет: он и механизм включает, и шар докатывает
export const EXTRA = {
  pit: { fun: { lava: 12, stone: 40 }, ghost: true },
  rubble: { fun: { barrel: 60 } },
  well: { fun: { oil: 8 }, ghost: true },
  lava: { fun: { ice: 20 }, ghost: true },
  ice: { fun: { barrel: 60 } },
  plate: { fun: { iron: 120, lava: 60 } },
  steam: { fun: { steam: 40 } },
  domino: { fun: { wind: 60, stone: 120 }, easy: true },
  dam: { fun: { water: 10, barrel: 60 }, haunt: true },
  vessels: { fun: { oil: 20, sand: 27 }, ghost: true },
  powder: { fun: { lava: 60, hammer: 60 } },
  tower: { fun: { hammer: 25 } }, // выпуски 27–34 звезды тут не давали: песок скатывал шар сам. С мелким песком он обычно застревает на полпути
  mill: { fun: { wind: 45, oil: 32 }, easy: true },
  cannon: { fun: { lava: 60, steam: 40 }, free: true, easy: true },
  chain: { fun: { iron: 70, spark: 60 } },
  gap: { fun: { magnet: 60, fire: 60 } },
  fuse: { fun: { hammer: 100, fire: 100 } },
  thaw: { fun: { iron: 120, spark: 60 } },
  lock: { fun: { spark: 60 } },
  magnet: { fun: { stone: 120, water: 50 } },
  dune: { fun: { hand: 110 }, free: true },
  geyser: { fun: { stone: 150 }, free: true },
  pump: { fun: { iron: 120, spark: 10 } },
  crane: { fun: { iron: 150, fire: 60 } },
  gale: { fun: { stone: 110 } },
  updraft: { fun: { sand: 26, oil: 22 }, free: true },
  lake: { fun: { ice: 20, stone: 16 }, free: true },
  drain: { fun: { hammer: 26 } },
  factory: { fun: { iron: 25 } }
};
