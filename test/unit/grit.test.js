// Свой песок первого этапа
import test from 'node:test';
import assert from 'node:assert/strict';
import { CROWD, GRIT, SPECKS } from '../../src/engine/grit.js';
import { LIMIT, MAXP } from '../../src/config.js';
import { STAGES } from '../../src/stages.js';

test('свой песок только на первом этапе', () => { assert.deepEqual(STAGES.filter(s => s.grit).map(s => s.id), ['pit']); });
test('песок не вода: есть и трение, и сухое торможение, а стронуть его труднее, чем вести', () => { for (const [k, v] of Object.entries(GRIT)) assert.ok(Number.isFinite(v) && v >= 0, k); assert.ok(GRIT.mu >= .5 && GRIT.brake >= .2 && GRIT.slide > 0 && GRIT.slide < 1); });
test('лишние кубики помещаются в память', () => { assert.ok(LIMIT * CROWD * 1.3 < MAXP); assert.ok(SPECKS > 1); });
