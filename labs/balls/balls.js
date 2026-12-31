// Шары песочницы. bounce: доля скорости после удара; pull: во сколько раз сильнее обычного тянет вниз; rho: плотность; grip: цепкость;
// drag: торможение о воздух; speed: сила толчка; spring: отдача батута; soft: насколько шар мнётся на экране
export const BALLS = [
  { id: 'classic', name: 'Как сейчас', about: 'Физика из игры, но шар круглый', bounce: .375, pull: 1, rho: .16, grip: .75, drag: .05, speed: 1, spring: 1, soft: .25 },
  { id: 'football', name: 'Футбольный', about: 'Катится далеко, скачет в меру', bounce: .66, pull: 1, rho: .16, grip: .6, drag: .04, speed: 1.12, spring: 1.05, soft: .4 },
  { id: 'basketball', name: 'Баскетбольный', about: 'Высоко и ровно отскакивает', bounce: .8, pull: 1.1, rho: .3, grip: 1, drag: .04, speed: 1, spring: 1.1, soft: .45 },
  { id: 'jumper', name: 'Попрыгун', about: 'Скачет как бешеный, цепляется за стены', bounce: 0.88, pull: 1.15, rho: .4, grip: 1.1, drag: .02, speed: 1, spring: 1.2, soft: .3 },
  { id: 'bowling', name: 'Боулинг', about: 'Падает камнем и всё сносит', bounce: .08, pull: 1.6, rho: 3, grip: .3, drag: .02, speed: 1, spring: 1, soft: 0 },
  { id: 'beach', name: 'Пляжный', about: 'Лёгкий, летит медленно и долго', bounce: .7, pull: .4, rho: .04, grip: .5, drag: .35, speed: 1.15, spring: 1.3, soft: .8 },
  { id: 'jelly', name: 'Желейка', about: 'Плющится, дрожит и смотрит на вас', bounce: .55, pull: .85, rho: .3, grip: 1.1, drag: .08, speed: 1, spring: 1.15, soft: 2 },
];
export const ballById = id => BALLS.find(b => b.id === id) || BALLS[0];
