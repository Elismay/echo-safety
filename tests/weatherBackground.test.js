import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getWeatherBackgroundImageKey,
  getWeatherCodeInfo,
} from '../src/utils/weatherCodes.js';

test('maps Open-Meteo weather codes to background categories', () => {
  const cases = [
    [0, 'sunny'],
    [1, 'sunny'],
    [2, 'cloudy'],
    [3, 'cloudy'],
    [45, 'foggy'],
    [51, 'rainy'],
    [61, 'rainy'],
    [71, 'snowy'],
    [95, 'thunderstorm'],
    [999, 'cloudy'],
  ];

  for (const [code, expected] of cases) {
    assert.equal(getWeatherCodeInfo(code).backgroundKey, expected);
  }
});

test('uses the night image for clear, cloudy, and foggy night conditions', () => {
  for (const category of ['sunny', 'cloudy', 'foggy']) {
    assert.equal(getWeatherBackgroundImageKey(category, false), 'night');
  }
  assert.equal(getWeatherBackgroundImageKey('rainy', false), 'rainy');
  assert.equal(getWeatherBackgroundImageKey('snowy', false), 'snowy');
  assert.equal(getWeatherBackgroundImageKey('sunny', true), 'sunny');
});
