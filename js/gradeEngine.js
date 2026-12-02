(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GradeEngine = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const WEIGHTS = Object.freeze({
    prelim: 0.30,
    midterm: 0.30,
    final: 0.40,
  });

  const TERM_ACTIVITY_WEIGHTS = Object.freeze({
    auxiliary: 0.20,
    minor: 0.40,
    major: 0.40,
  });

  const DEFAULT_PASSING_GRADE = 60;

  // City College of Calamba (CCC) Official Grading System
  const CCC_SCALE = Object.freeze([
    { min: 96, max: 100, eq: '1', numericEq: 1.00, label: 'PASSED' },
    { min: 92, max: 95, eq: '1.25', numericEq: 1.25, label: 'PASSED' },
    { min: 88, max: 91, eq: '1.5', numericEq: 1.50, label: 'PASSED' },
    { min: 84, max: 87, eq: '1.75', numericEq: 1.75, label: 'PASSED' },
    { min: 80, max: 83, eq: '2', numericEq: 2.00, label: 'PASSED' },
    { min: 75, max: 79, eq: '2.25', numericEq: 2.25, label: 'PASSED' },
    { min: 70, max: 74, eq: '2.5', numericEq: 2.50, label: 'PASSED' },
    { min: 65, max: 69, eq: '2.75', numericEq: 2.75, label: 'PASSED' },
    { min: 60, max: 64, eq: '3', numericEq: 3.00, label: 'PASSED' },
    { min: 55, max: 59, eq: '4', numericEq: 4.00, label: 'FAILED' },
    { min: 0, max: 54, eq: 'FAILED', numericEq: 5.00, label: 'FAILED' },
  ]);

  const PH_SCALE = CCC_SCALE;

  function roundTo(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((value + Number.EPSILON) * factor) / factor;
  }

  function clampGrade(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return null;
    if (num < 0) return 0;
    if (num > 100) return 100;
    return num;
  }

  function isValidGrade(value) {
    if (value === '' || value === null || value === undefined) return false;
    const num = Number(value);
    return Number.isFinite(num) && num >= 0 && num <= 100;
  }

  /**
   * Computes a college final rating using CCC rules:
   * - Term grades (Prelim, Midterm, Final) are rounded to the nearest whole number.
   * - Weights: Prelim (30%) + Midterm (30%) + Final (40%)
   * - Final percentage is rounded to the nearest whole number for CCC grade lookup.
   */
  function computeSemestralGrade(prelim, midterm, finalGrade) {
    const passMark = DEFAULT_PASSING_GRADE;

    if (!isValidGrade(prelim) || !isValidGrade(midterm) || !isValidGrade(finalGrade)) {
      return {
        valid: false,
        prelimWeighted: 0,
        midtermWeighted: 0,
        finalWeighted: 0,
        exactTotal: 0,
        total: 0,
        passed: false,
        passingThreshold: passMark,
        equivalent: null,
      };
    }

    const p = Math.round(Number(prelim));
    const m = Math.round(Number(midterm));
    const f = Math.round(Number(finalGrade));

    const prelimWeighted = p * WEIGHTS.prelim;
    const midtermWeighted = m * WEIGHTS.midterm;
    const finalWeighted = f * WEIGHTS.final;
    const rawTotal = prelimWeighted + midtermWeighted + finalWeighted;
    const exactTotal = roundTo(rawTotal, 2);
    const total = Math.round(rawTotal);

    const equivalent = getGradeEquivalent(total, passMark);

    return {
      valid: true,
      prelim: p,
      midterm: m,
      final: f,
      prelimWeighted: roundTo(prelimWeighted, 2),
      midtermWeighted: roundTo(midtermWeighted, 2),
      finalWeighted: roundTo(finalWeighted, 2),
      rawTotal,
      exactTotal,
      total,
      passed: total >= passMark,
      passingThreshold: passMark,
      equivalent,
    };
  }

  /**
   * Maps a 0-100 percentage grade to the City College of Calamba (CCC) scale.
   * Respects custom passing threshold if raised above CCC's default 60%.
   */
  function getGradeEquivalent(percentage) {
    const passMark = DEFAULT_PASSING_GRADE;
    const clamped = clampGrade(percentage);
    if (clamped === null) return null;

    const score = Math.round(clamped);

    for (let i = 0; i < CCC_SCALE.length; i++) {
      const band = CCC_SCALE[i];
      if (score >= band.min) {
        if (score < passMark && band.label === 'PASSED') {
          return {
            eq: 'FAILED',
            numericEq: 5.00,
            label: 'FAILED',
          };
        }
        return {
          eq: band.eq,
          numericEq: band.numericEq,
          label: score >= passMark ? band.label : 'FAILED',
        };
      }
    }

    return {
      eq: 'FAILED',
      numericEq: 5.00,
      label: 'FAILED',
    };
  }

  /**
   * Calculates the Final Grade (40%) needed to achieve targetGrade
   * given Prelim (30%) and Midterm (30%).
   */
  function computeRequiredFinal(prelim, midterm, targetGrade) {
    if (!isValidGrade(prelim) || !isValidGrade(midterm) || !isValidGrade(targetGrade)) {
      return { valid: false };
    }

    const p = Number(prelim);
    const m = Number(midterm);
    const target = Number(targetGrade);

    const currentStanding = p * WEIGHTS.prelim + m * WEIGHTS.midterm;
    const requiredRaw = (target - currentStanding) / WEIGHTS.final;
    const required = roundTo(requiredRaw, 2);
    const maxPossible = roundTo(currentStanding + 100 * WEIGHTS.final, 2);
    const minPossible = roundTo(currentStanding, 2);

    let status = 'achievable';
    if (requiredRaw > 100) {
      status = 'impossible';
    } else if (requiredRaw <= 0) {
      status = 'secured';
    }

    return {
      valid: true,
      currentStanding: roundTo(currentStanding, 2),
      requiredFinal: required,
      requiredClamped: roundTo(Math.max(0, Math.min(100, requiredRaw)), 2),
      maxPossible,
      minPossible,
      target: roundTo(target, 2),
      status,
    };
  }

  /**
   * Computes percentage score for an activity category (Auxiliary, Minor, or Major)
   * from a list of individual activities { name, score, maxScore }.
   */
  function computeActivityCategory(items) {
    if (!Array.isArray(items) || items.length === 0) {
      return {
        valid: true,
        count: 0,
        totalScore: 0,
        totalMax: 0,
        percentage: 0,
      };
    }

    let count = 0;
    let totalScore = 0;
    let totalMax = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i] || {};
      const rawScore = item.score;
      const rawMax = item.maxScore === undefined || item.maxScore === '' ? 100 : item.maxScore;

      if (rawScore === '' || rawScore === null || rawScore === undefined) {
        continue;
      }

      const score = Number(rawScore);
      const maxScore = Number(rawMax);

      if (!Number.isFinite(score) || !Number.isFinite(maxScore) || score < 0 || maxScore <= 0) {
        return {
          valid: false,
          count: 0,
          totalScore: 0,
          totalMax: 0,
          percentage: 0,
        };
      }

      count++;
      totalScore += score;
      totalMax += maxScore;
    }

    if (count === 0 || totalMax <= 0) {
      return {
        valid: true,
        count: 0,
        totalScore: 0,
        totalMax: 0,
        percentage: 0,
      };
    }

    const rawPct = (totalScore / totalMax) * 100;
    const percentage = roundTo(Math.max(0, Math.min(100, rawPct)), 2);

    return {
      valid: true,
      count,
      totalScore: roundTo(totalScore, 2),
      totalMax: roundTo(totalMax, 2),
      percentage,
    };
  }

  /**
   * Computes a term grade (Prelim, Midterm, or Final) from activity categories:
   * Auxiliary (20%) + Minor Activity (40%) + Major Activity (40%).
   */
  function computeTermFromActivities(termActivities) {
    const data = termActivities || {};
    const aux = computeActivityCategory(data.auxiliary || []);
    const minor = computeActivityCategory(data.minor || []);
    const major = computeActivityCategory(data.major || []);

    const hasAnyItem = aux.count + minor.count + major.count > 0;
    const valid = aux.valid && minor.valid && major.valid && hasAnyItem;

    const auxWeighted = roundTo(aux.percentage * TERM_ACTIVITY_WEIGHTS.auxiliary, 2);
    const minorWeighted = roundTo(minor.percentage * TERM_ACTIVITY_WEIGHTS.minor, 2);
    const majorWeighted = roundTo(major.percentage * TERM_ACTIVITY_WEIGHTS.major, 2);
    const rawTotal = roundTo(
      aux.percentage * TERM_ACTIVITY_WEIGHTS.auxiliary +
      minor.percentage * TERM_ACTIVITY_WEIGHTS.minor +
      major.percentage * TERM_ACTIVITY_WEIGHTS.major,
      2
    );
    const total = Math.round(rawTotal);

    return {
      valid,
      hasAnyItem,
      rawTotal,
      total,
      auxiliary: Object.assign({}, aux, { weight: 20, weighted: auxWeighted }),
      minor: Object.assign({}, minor, { weight: 40, weighted: minorWeighted }),
      major: Object.assign({}, major, { weight: 40, weighted: majorWeighted }),
    };
  }

  /**
   * Computes a single period grade from optional sub-components
   * (e.g. Quizzes, Class Standing/Activities, Major Exam) whose weights sum to 100%.
   */
  function computePeriodFromComponents(components) {
    if (!Array.isArray(components) || components.length === 0) {
      return { valid: false, grade: 0, totalWeight: 0 };
    }

    let weightedSum = 0;
    let totalWeight = 0;

    for (let i = 0; i < components.length; i++) {
      const item = components[i];
      const score = Number(item.score);
      const weight = Number(item.weight);
      if (!Number.isFinite(score) || !Number.isFinite(weight) || score < 0 || score > 100 || weight < 0) {
        return { valid: false, grade: 0, totalWeight: 0 };
      }
      weightedSum += score * (weight / 100);
      totalWeight += weight;
    }

    if (Math.abs(totalWeight - 100) > 0.01) {
      return { valid: false, grade: 0, totalWeight: roundTo(totalWeight, 2) };
    }

    return {
      valid: true,
      grade: roundTo(weightedSum, 2),
      totalWeight: roundTo(totalWeight, 2),
    };
  }

  /**
   * Computes overall semester GWA across multiple saved subjects weighted by units.
   */
  function computeSemesterGWA(subjects) {
    const passMark = DEFAULT_PASSING_GRADE;
    if (!Array.isArray(subjects) || subjects.length === 0) {
      return {
        subjectCount: 0,
        totalUnits: 0,
        weightedPercentage: 0,
        weightedPhGwa: 0,
        passedCount: 0,
        failedCount: 0,
      };
    }

    let totalUnits = 0;
    let sumPercentUnits = 0;
    let sumPhUnits = 0;
    let passedCount = 0;
    let failedCount = 0;
    let validCount = 0;

    for (let i = 0; i < subjects.length; i++) {
      const sub = subjects[i];
      const units = Number(sub.units);
      const res = computeSemestralGrade(sub.prelim, sub.midterm, sub.final, passMark);
      if (!res.valid || !Number.isFinite(units) || units <= 0) continue;

      validCount++;
      totalUnits += units;
      sumPercentUnits += res.total * units;
      sumPhUnits += res.equivalent.numericEq * units;
      if (res.passed) passedCount++;
      else failedCount++;
    }

    if (totalUnits === 0) {
      return {
        subjectCount: validCount,
        totalUnits: 0,
        weightedPercentage: 0,
        weightedPhGwa: 0,
        passedCount,
        failedCount,
      };
    }

    return {
      subjectCount: validCount,
      totalUnits: roundTo(totalUnits, 2),
      weightedPercentage: roundTo(sumPercentUnits / totalUnits, 2),
      weightedPhGwa: roundTo(sumPhUnits / totalUnits, 2),
      passedCount,
      failedCount,
    };
  }

  return {
    DEFAULT_PASSING_GRADE,
    WEIGHTS,
    TERM_ACTIVITY_WEIGHTS,
    CCC_SCALE,
    PH_SCALE,
    roundTo,
    isValidGrade,
    computeSemestralGrade,
    getGradeEquivalent,
    computeRequiredFinal,
    computeActivityCategory,
    computeTermFromActivities,
    computePeriodFromComponents,
    computeSemesterGWA,
  };
});
