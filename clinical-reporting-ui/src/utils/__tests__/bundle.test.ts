import { describe, it, expect } from 'vitest';
import type { Bundle } from '../../types/domino';
import {
  getDominoBundleUrl,
  getBundleStageNames,
  deriveBundleStageIndex,
  getBundleProgress,
} from '../bundle';

function makeBundle(overrides: Partial<Bundle> = {}): Bundle {
  return { id: 'b1', ...overrides } as Bundle;
}

function stage(name: string) {
  return { stage: { name } } as NonNullable<Bundle['stages']>[number];
}

describe('getDominoBundleUrl', () => {
  it('returns null without a bundle', () => {
    expect(getDominoBundleUrl(null)).toBeNull();
  });

  it('returns null when the bundle has no id', () => {
    expect(getDominoBundleUrl({} as Bundle)).toBeNull();
  });

  it('falls back to the flat governance path without owner/project', () => {
    const url = getDominoBundleUrl(makeBundle());
    expect(url).toMatch(/\/governance\/bundles\/b1$/);
  });

  it('builds the scoped project path with owner and project', () => {
    const url = getDominoBundleUrl(makeBundle({ projectOwner: 'alice', projectName: 'Alpha Study' }));
    expect(url).toContain('/u/alice/Alpha%20Study/governance/bundle/b1');
  });

  it('appends policy, version, and a slugified stage for the evidence URL', () => {
    const url = getDominoBundleUrl(
      makeBundle({
        projectOwner: 'alice',
        projectName: 'alpha',
        policyId: 'p1',
        policyVersionId: 'v1',
      }),
      'Self QC',
    );
    expect(url).toContain('/policy/p1/version/v1/evidence/stage/self-qc');
  });

  it('accepts an options object and appends the findings page', () => {
    const url = getDominoBundleUrl(
      makeBundle({ projectOwner: 'a', projectName: 'p' }),
      { findingsPage: true },
    );
    expect(url).toMatch(/\/findings$/);
  });

  it('appends a specific finding id', () => {
    const url = getDominoBundleUrl(
      makeBundle({ projectOwner: 'a', projectName: 'p' }),
      { findingId: 'f9' },
    );
    expect(url).toMatch(/\/finding\/f9$/);
  });
});

describe('getBundleStageNames', () => {
  it('returns an empty array when there are no stages', () => {
    expect(getBundleStageNames(makeBundle())).toEqual([]);
  });

  it('maps stage names and drops blanks', () => {
    const bundle = makeBundle({
      stages: [stage('Self QC'), stage('Double Programming'), {} as never],
    });
    expect(getBundleStageNames(bundle)).toEqual(['Self QC', 'Double Programming']);
  });
});

describe('deriveBundleStageIndex', () => {
  it('returns 0 with no stages', () => {
    expect(deriveBundleStageIndex(makeBundle())).toBe(0);
  });

  it('matches the current stage by exact name', () => {
    const bundle = makeBundle({
      stage: 'Double Programming',
      stages: [stage('Self QC'), stage('Double Programming')],
    });
    expect(deriveBundleStageIndex(bundle)).toBe(1);
  });

  it('falls back to a fuzzy first-word match', () => {
    const bundle = makeBundle({
      stage: 'Self',
      stages: [stage('Self QC'), stage('Double Programming')],
    });
    expect(deriveBundleStageIndex(bundle)).toBe(0);
  });
});

describe('getBundleProgress', () => {
  it('returns 0 for a single-stage, non-complete bundle', () => {
    expect(getBundleProgress(makeBundle({ stages: [stage('Self QC')], state: 'Active' }))).toBe(0);
  });

  it('returns 100 for a single-stage, complete bundle', () => {
    expect(getBundleProgress(makeBundle({ stages: [stage('Self QC')], state: 'Complete' }))).toBe(100);
  });

  it('returns the ratio across multiple stages', () => {
    const bundle = makeBundle({
      stage: 'Double Programming',
      state: 'Active',
      stages: [stage('Self QC'), stage('Double Programming'), stage('Final')],
    });
    expect(getBundleProgress(bundle)).toBe(50);
  });

  it('returns 100 when complete regardless of stage index', () => {
    const bundle = makeBundle({
      stage: 'Self QC',
      state: 'Complete',
      stages: [stage('Self QC'), stage('Double Programming'), stage('Final')],
    });
    expect(getBundleProgress(bundle)).toBe(100);
  });
});
