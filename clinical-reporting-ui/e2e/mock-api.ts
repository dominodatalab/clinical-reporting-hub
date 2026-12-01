import type { Page, Route } from '@playwright/test';

/**
 * Deterministic fixtures + a single `page.route` handler for every `/api/v1/*`
 * endpoint the dashboard uses. Tests call `mockApi(page, opts)` before navigating,
 * so the UI renders known data with no backend. Write endpoints (reassign PATCH,
 * report POST) are stubbed with success responses.
 */

export interface MockStage {
  stageId: string;
  stage: { name: string };
  assignee?: { id: string; name?: string } | null;
}

export interface MockBundle {
  id: string;
  name: string;
  state: string;
  projectId: string;
  projectName: string;
  policyName: string;
  stage: string;
  stages: MockStage[];
  createdAt: string;
}

export interface MockApproval {
  id: string;
  name: string;
  status: string;
}

export interface MockMember {
  id: string;
  userName: string;
  firstName?: string;
  lastName?: string;
}

export const DEFAULT_BUNDLES: MockBundle[] = [
  {
    id: 'b1',
    name: 'ADSL Dataset',
    state: 'Active',
    projectId: 'p1',
    projectName: 'Alpha Study',
    policyName: 'SDTM Level 1',
    stage: 'Self QC',
    stages: [{ stageId: 's1', stage: { name: 'Self QC' } }],
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'b2',
    name: 'Demographics Table',
    state: 'Complete',
    projectId: 'p2',
    projectName: 'Beta Study',
    policyName: 'TFL Level 2',
    stage: 'Double Programming',
    stages: [{ stageId: 's2', stage: { name: 'Double Programming' } }],
    createdAt: '2026-01-02T00:00:00Z',
  },
];

const DEFAULT_MEMBERS: MockMember[] = [
  { id: 'u2', userName: 'reviewer', firstName: 'Rev', lastName: 'Iewer' },
];

const SELF = { id: 'u1', userName: 'integration-test', firstName: 'Integration', lastName: 'Test' };
const DEFAULT_TERMINOLOGY = { bundle: 'Bundle', policy: 'Policy' };

function json(route: Route, body: unknown) {
  return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
}

export interface MockOptions {
  bundles?: MockBundle[];
  approvals?: MockApproval[];
  findings?: Array<Record<string, unknown>>;
  gates?: Array<Record<string, unknown>>;
  collaborators?: MockMember[];
  /** Override the stage-reassign PATCH response (defaults to a verified success). */
  reassignResponse?: Record<string, unknown>;
  /** Override the whitelabel terminology returned by `/terminology`. */
  terminology?: { bundle: string; policy: string };
  /** When set, `/governance/bundles` responds with this HTTP status instead of data. */
  bundlesStatus?: number;
}

/** Register the `/api/v1/*` mock handler on the page. Call before `page.goto`. */
export async function mockApi(page: Page, opts: MockOptions = {}): Promise<void> {
  const bundles = opts.bundles ?? DEFAULT_BUNDLES;
  const approvals = opts.approvals ?? [];
  const findings = opts.findings ?? [];
  const gates = opts.gates ?? [];
  const collaborators = opts.collaborators ?? DEFAULT_MEMBERS;
  const reassignResponse = opts.reassignResponse ?? { verified: true, assignee: { id: 'u2', name: 'reviewer' } };
  const terminology = opts.terminology ?? DEFAULT_TERMINOLOGY;

  await page.route('**/api/v1/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;
    const method = route.request().method();

    // ── writes ──
    if (path.endsWith('/bundles/report')) {
      // Minimal valid PDF so the client's blob download fires.
      return route.fulfill({
        status: 200,
        contentType: 'application/pdf',
        body: Buffer.from('%PDF-1.4\n%%EOF\n'),
      });
    }
    if (method === 'PATCH' && path.includes('/stages/')) return json(route, reassignResponse);

    // ── reads ──
    if (path.endsWith('/users/self')) return json(route, SELF);
    if (path.endsWith('/users')) return json(route, []);
    if (path.endsWith('/projects')) {
      return json(route, [
        { id: 'p1', name: 'Alpha Study', ownerUsername: 'integration-test' },
        { id: 'p2', name: 'Beta Study', ownerUsername: 'integration-test' },
      ]);
    }
    if (path.endsWith('/collaborators')) return json(route, collaborators);
    if (path.endsWith('/git-info')) return json(route, {});
    if (path.endsWith('/terminology')) return json(route, terminology);
    if (path.endsWith('/data-explorer-url')) return json(route, { url: null });
    if (path.endsWith('/policy-overviews')) return json(route, { data: [] });
    if (path.endsWith('/attachment-overviews')) return json(route, { data: [] });
    if (path.endsWith('/approvals')) return json(route, approvals);
    if (path.endsWith('/findings')) return json(route, { data: findings });
    if (path.endsWith('/gates')) return json(route, gates);
    if (path.endsWith('/snapshots')) return json(route, { data: [] });

    if (path.endsWith('/detail')) {
      const id = path.split('/').slice(-2)[0];
      const bundle = bundles.find((b) => b.id === id) ?? bundles[0];
      return json(route, { bundle, policy: { id: 'pol1', name: 'Policy', stages: [] }, evidenceMap: {} });
    }
    if (path.endsWith('/governance/bundles')) {
      if (opts.bundlesStatus && opts.bundlesStatus >= 400) {
        return route.fulfill({
          status: opts.bundlesStatus,
          contentType: 'application/json',
          body: '{"detail":"Failed to list bundles"}',
        });
      }
      return json(route, { data: bundles });
    }

    return route.fulfill({ status: 404, contentType: 'application/json', body: '{"detail":"unmocked"}' });
  });
}
