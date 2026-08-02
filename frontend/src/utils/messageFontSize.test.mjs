import test from 'node:test';
import assert from 'node:assert/strict';
import { getMessageFontSizeValue } from './messageFontSize.js';

test('maps small, medium, and large to the expected pixel values', () => {
  assert.equal(getMessageFontSizeValue('small'), '14px');
  assert.equal(getMessageFontSizeValue('medium'), '16px');
  assert.equal(getMessageFontSizeValue('large'), '18px');
});
