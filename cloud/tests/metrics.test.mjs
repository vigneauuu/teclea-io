import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAccuracy,
  computeWpm,
  isLessonUnlocked,
  countCompletedLessons,
  nextLessonIndex,
  formatTypingHtml,
  buildWpmChartSvg,
  esc
} from '../../web/metrics.js';

test('computeWpm calculates standard 5-char words per minute and handles zero/negative safely', () => {
  assert.equal(computeWpm(0, 60), 0);
  assert.equal(computeWpm(100, 0), 0);
  assert.equal(computeWpm(100, -5), 0);
  assert.equal(computeWpm(250, 60), 50);
  assert.equal(computeWpm(125, 30), 50);
  assert.equal(computeWpm(60, 15), 48);
  assert.equal(computeWpm(52, 20), 31.2);
});

test('computeAccuracy computes ratio with one decimal and defaults to 100 when empty', () => {
  assert.equal(computeAccuracy(0, 0), 100);
  assert.equal(computeAccuracy(100, 0), 100);
  assert.equal(computeAccuracy(90, 10), 90);
  assert.equal(computeAccuracy(95, 5), 95);
  assert.equal(computeAccuracy(40, 1), 97.6);
  assert.equal(computeAccuracy(0, 5), 0);
});

test('lesson unlocking progresses strictly in order and computes completed/next indices', () => {
  const empty = [];
  assert.equal(isLessonUnlocked(0, empty), true);
  assert.equal(isLessonUnlocked(1, empty), false);
  assert.equal(isLessonUnlocked(-1, empty), false);
  assert.equal(countCompletedLessons(empty), 0);
  assert.equal(nextLessonIndex(empty, 18), 0);

  // Failed attempt on lesson 0 must not unlock lesson 1
  const failed0 = [{ lesson: 0, passed: 0, accuracy: 82 }];
  assert.equal(isLessonUnlocked(1, failed0), false);
  assert.equal(countCompletedLessons(failed0), 0);
  assert.equal(nextLessonIndex(failed0, 18), 0);

  // Passed lessons 0 and 1 unlock 2 but not 3
  const passed01 = [
    { lesson: 0, passed: 1, accuracy: 98 },
    { lesson: 1, passed: 1, accuracy: 96 },
    { lesson: 2, passed: 0, accuracy: 88 }
  ];
  assert.equal(isLessonUnlocked(0, passed01), true);
  assert.equal(isLessonUnlocked(1, passed01), true);
  assert.equal(isLessonUnlocked(2, passed01), true);
  assert.equal(isLessonUnlocked(3, passed01), false);
  assert.equal(countCompletedLessons(passed01), 2);
  assert.equal(nextLessonIndex(passed01, 18), 2);

  // Completing all lessons caps nextLessonIndex at last lesson
  const allPassed = Array.from({ length: 18 }, (_, i) => ({ lesson: i, passed: 1 }));
  assert.equal(countCompletedLessons(allPassed), 18);
  assert.equal(nextLessonIndex(allPassed, 18), 17);
});

test('formatTypingHtml escapes untrusted characters and marks cursor, typed and wrong spans', () => {
  const markup = formatTypingHtml('<script> a', 3, ['<', 'x', 'c'], Infinity, 2);
  assert.doesNotMatch(markup, /<script>/);
  assert.match(markup, /&lt;/);
  assert.match(markup, /class="typed"/);
  assert.match(markup, /class="wrong"/);
  assert.match(markup, /is-recent/);
  assert.match(markup, /class="cursor"/);
  assert.equal(esc(`"a'&<>`), '&quot;a&#39;&amp;&lt;&gt;');
});

test('buildWpmChartSvg renders accessible SVG chart with escaped labels and error markers', () => {
  const svg = buildWpmChartSvg([20, 35, 48, 42], [1, 3], { label: 'Ritmo <test>' });
  assert.match(svg, /<svg /);
  assert.match(svg, /Ritmo &lt;test&gt;/);
  assert.match(svg, /chart-line/);
  assert.match(svg, /chart-err-dot/);
});
