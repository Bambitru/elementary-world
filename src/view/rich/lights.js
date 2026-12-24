// Свет этапов: солнце, небо, отсвет земли и то, что видно под островом. Цвета линейные. Новый свет это одна запись
export const LIGHTS = {
  day: { sun: [-.50, .74, -.45], sunC: [2.65, 2.26, 1.70], zen: [.27, .50, .98], hor: [.62, .80, 1.05], gnd: [.21, .24, .13], deep: [.012, .125, .33], cloud: [1.0, .98, .95], cover: .52, haze: .007, glow: 1, motes: 0, tone: [1.02, 1.0, .98] },
  sunset: { sun: [-.70, .56, -.44], sunC: [3.25, 1.82, .88], zen: [.32, .36, .74], hor: [1.0, .60, .46], gnd: [.30, .20, .12], deep: [.070, .060, .22], cloud: [1.08, .74, .62], cover: .50, haze: .014, glow: 1, motes: 0, tone: [1.05, .99, .95] },
  noon: { sun: [-.36, .86, -.36], sunC: [2.6, 2.32, 1.90], zen: [.22, .55, .92], hor: [.55, .88, .98], gnd: [.17, .26, .16], deep: [.004, .17, .27], cloud: [1.0, 1.0, 1.0], cover: .55, haze: .006, glow: 1, motes: 0, tone: [.99, 1.01, 1.0] },
  volcano: { sun: [-.60, .66, -.45], sunC: [2.1, 1.28, .98], zen: [.22, .17, .34], hor: [.34, .13, .12], gnd: [.34, .10, .04], deep: [.040, .008, .010], cloud: [.13, .085, .105], cover: .47, haze: .022, glow: 1.15, motes: 1, tone: [1.03, .98, 1.0], lava: 1 },
  winter: { sun: [-.58, .60, -.55], sunC: [2.75, 2.10, 1.75], zen: [.22, .36, .84], hor: [.62, .56, .86], gnd: [.26, .31, .46], deep: [.035, .095, .30], cloud: [1.08, .92, .98], cover: .50, haze: .008, expose: .68, glow: 1, motes: 2, tone: [1.0, .985, 1.02] }
};
const OF = { pit: 'day', rubble: 'sunset', well: 'noon', sandbox: 'day' }, BY = ['day', 'volcano', 'winter'];
export const lightOf = stage => LIGHTS[OF[stage.id] || BY[stage.theme] || 'day'];
