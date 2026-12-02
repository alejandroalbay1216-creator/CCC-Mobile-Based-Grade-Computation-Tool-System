const test = require('node:test');
const assert = require('node:assert/strict');
const Engine = require('../js/gradeEngine.js');

test('WEIGHTS follow 30% Prelim, 30% Midterm, 40% Final', () => {
  assert.equal(Engine.WEIGHTS.prelim, 0.30);
  assert.equal(Engine.WEIGHTS.midterm, 0.30);
  assert.equal(Engine.WEIGHTS.final, 0.40);
  assert.equal(
    Engine.roundTo(Engine.WEIGHTS.prelim + Engine.WEIGHTS.midterm + Engine.WEIGHTS.final, 2),
    1
  );
  assert.equal(Engine.DEFAULT_PASSING_GRADE, 60);
});

test('CCC Grading System brackets match City College of Calamba scale', () => {
  const cases = [
    [100, '1', 'PASSED'],
    [96, '1', 'PASSED'],
    [95, '1.25', 'PASSED'],
    [92, '1.25', 'PASSED'],
    [91, '1.5', 'PASSED'],
    [88, '1.5', 'PASSED'],
    [87, '1.75', 'PASSED'],
    [84, '1.75', 'PASSED'],
    [83, '2', 'PASSED'],
    [80, '2', 'PASSED'],
    [79, '2.25', 'PASSED'],
    [75, '2.25', 'PASSED'],
    [74, '2.5', 'PASSED'],
    [70, '2.5', 'PASSED'],
    [69, '2.75', 'PASSED'],
    [65, '2.75', 'PASSED'],
    [64, '3', 'PASSED'],
    [60, '3', 'PASSED'],
    [59, '4', 'FAILED'],
    [55, '4', 'FAILED'],
    [54, 'FAILED', 'FAILED'],
    [0, 'FAILED', 'FAILED'],
  ];

  for (const [score, expectedEq, expectedLabel] of cases) {
    const eq = Engine.getGradeEquivalent(score, 60);
    assert.equal(eq.eq, expectedEq, `Score ${score} expected ${expectedEq}`);
    assert.equal(eq.label, expectedLabel, `Score ${score} expected ${expectedLabel}`);
  }
});

test('computeSemestralGrade rounds term grades and computes 30/30/40 CCC rating', () => {
  // 80 * 0.30 = 24, 90 * 0.30 = 27, 85 * 0.40 = 34 => 85 (1.75 PASSED in CCC)
  const res = Engine.computeSemestralGrade(80, 90, 85, 60);
  assert.equal(res.valid, true);
  assert.equal(res.prelimWeighted, 24);
  assert.equal(res.midtermWeighted, 27);
  assert.equal(res.finalWeighted, 34);
  assert.equal(res.total, 85);
  assert.equal(res.passed, true);
  assert.equal(res.equivalent.eq, '1.75');
  assert.equal(res.equivalent.label, 'PASSED');

  // Decimal term grades rounded to nearest whole number: 84.6->85, 83.4->83, 87.5->88
  // 85*0.3 + 83*0.3 + 88*0.4 = 25.5 + 24.9 + 35.2 = 85.6 => rounded 86 (1.75 PASSED)
  const roundedTerms = Engine.computeSemestralGrade(84.6, 83.4, 87.5, 60);
  assert.equal(roundedTerms.prelim, 85);
  assert.equal(roundedTerms.midterm, 83);
  assert.equal(roundedTerms.final, 88);
  assert.equal(roundedTerms.exactTotal, 85.6);
  assert.equal(roundedTerms.total, 86);
  assert.equal(roundedTerms.equivalent.eq, '1.75');
});

test('computeSemestralGrade handles failing and boundary CCC grades', () => {
  const condFail = Engine.computeSemestralGrade(58, 58, 58, 60);
  assert.equal(condFail.total, 58);
  assert.equal(condFail.passed, false);
  assert.equal(condFail.equivalent.eq, '4');
  assert.equal(condFail.equivalent.label, 'FAILED');

  const lowFail = Engine.computeSemestralGrade(50, 52, 54, 60);
  assert.equal(lowFail.total, 52);
  assert.equal(lowFail.passed, false);
  assert.equal(lowFail.equivalent.eq, 'FAILED');

  const passBoundary = Engine.computeSemestralGrade(60, 60, 60, 60);
  assert.equal(passBoundary.total, 60);
  assert.equal(passBoundary.passed, true);
  assert.equal(passBoundary.equivalent.eq, '3');
});

test('computeSemestralGrade rejects invalid or missing inputs', () => {
  assert.equal(Engine.computeSemestralGrade('', 80, 90).valid, false);
  assert.equal(Engine.computeSemestralGrade(-5, 80, 90).valid, false);
  assert.equal(Engine.computeSemestralGrade(80, 105, 90).valid, false);
});

test('computeRequiredFinal calculates What-If scenarios accurately', () => {
  // Prelim 80 (24) + Midterm 80 (24) = 48. Target 60 => (60 - 48) / 0.4 = 30
  const req = Engine.computeRequiredFinal(80, 80, 60);
  assert.equal(req.valid, true);
  assert.equal(req.currentStanding, 48);
  assert.equal(req.requiredFinal, 30);
  assert.equal(req.status, 'achievable');

  // Target 96 with 70/70 => standing 42, max 82 => impossible
  const imp = Engine.computeRequiredFinal(70, 70, 96);
  assert.equal(imp.status, 'impossible');
  assert.equal(imp.maxPossible, 82);

  // Target 50 with 90/90 => standing 54 => secured
  const sec = Engine.computeRequiredFinal(90, 90, 50);
  assert.equal(sec.status, 'secured');
});

test('computeSemesterGWA calculates unit-weighted CCC GWA', () => {
  const gwa = Engine.computeSemesterGWA([
    { code: 'A', units: 3, prelim: 90, midterm: 90, final: 90 }, // 90 -> 1.5
    { code: 'B', units: 3, prelim: 80, midterm: 80, final: 80 }, // 80 -> 2.0
  ], 60);

  assert.equal(gwa.subjectCount, 2);
  assert.equal(gwa.totalUnits, 6);
  assert.equal(gwa.weightedPercentage, 85);
  assert.equal(gwa.weightedPhGwa, 1.75);
  assert.equal(gwa.passedCount, 2);
  assert.equal(gwa.failedCount, 0);
});

test('TERM_ACTIVITY_WEIGHTS follow 20% Auxiliary, 40% Minor, 40% Major', () => {
  assert.equal(Engine.TERM_ACTIVITY_WEIGHTS.auxiliary, 0.20);
  assert.equal(Engine.TERM_ACTIVITY_WEIGHTS.minor, 0.40);
  assert.equal(Engine.TERM_ACTIVITY_WEIGHTS.major, 0.40);
});

test('computeActivityCategory computes percentage across multiple added activities', () => {
  const cat = Engine.computeActivityCategory([
    { name: 'Aux 1', score: 18, maxScore: 20 },
    { name: 'Aux 2', score: 9, maxScore: 10 },
    { name: 'Aux 3', score: '', maxScore: 10 },
  ]);
  assert.equal(cat.valid, true);
  assert.equal(cat.count, 2);
  assert.equal(cat.totalScore, 27);
  assert.equal(cat.totalMax, 30);
  assert.equal(cat.percentage, 90);

  const invalid = Engine.computeActivityCategory([
    { name: 'Bad', score: -1, maxScore: 10 },
  ]);
  assert.equal(invalid.valid, false);
});

test('computeTermFromActivities rounds term grade to nearest whole number', () => {
  // Aux: 85% -> 17.00, Minor: 84% -> 33.60, Major: 85% -> 34.00
  // Raw total = 84.60 -> rounded to nearest whole number = 85
  const term = Engine.computeTermFromActivities({
    auxiliary: [{ name: 'Aux 1', score: 85, maxScore: 100 }],
    minor: [{ name: 'Quiz 1', score: 84, maxScore: 100 }],
    major: [{ name: 'Term Exam', score: 85, maxScore: 100 }],
  });

  assert.equal(term.valid, true);
  assert.equal(term.rawTotal, 84.6);
  assert.equal(term.total, 85);
});
