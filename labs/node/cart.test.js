import test from 'node:test';
import assert from 'node:assert/strict';
import { addItem } from './cart.js';

test('empty cart gets its first item', () => assert.equal(addItem(0), 1));
test('cart retains prior items', () => assert.equal(addItem(9), 10));
