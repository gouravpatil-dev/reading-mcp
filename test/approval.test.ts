import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PreviewGate } from '../src/approval';

test('a preview can be confirmed until it expires', () => {
  let now = 0;
  const gate = new PreviewGate(1000, () => now);

  gate.recordPreview(['Dune', 688]);
  now = 999;
  assert.equal(gate.consumePreview(['Dune', 688]), true);

  gate.recordPreview(['Dune', 688]);
  now += 1000;
  assert.equal(gate.consumePreview(['Dune', 688]), false);
});
