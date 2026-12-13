import { materials } from './model.js';
import type { Material, Rates } from './model.js';
type Flow = { use?: Rates; make?: Rates };
const eps = 1e-8;
const net = (flow: Flow, id: Material) => (flow.make?.[id] ?? 0) - (flow.use?.[id] ?? 0);

function solve(matrix: number[][], rhs: number[]) {
  const rows = matrix.map((row, i) => [...row, rhs[i]]);
  for (let i = 0; i < rows.length; i++) {
    let pivot = i;
    for (let j = i + 1; j < rows.length; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    if (Math.abs(rows[pivot][i]) < eps) return null;
    [rows[pivot], rows[i]] = [rows[i], rows[pivot]];
    const scale = rows[i][i];
    rows[i] = rows[i].map((value) => value / scale);
    for (let j = 0; j < rows.length; j++)
      if (j !== i) {
        const coefficient = rows[j][i];
        rows[j] = rows[j].map((value, k) => value - coefficient * rows[i][k]);
      }
  }
  return rows.map((row) => row[rows.length]);
}

export function allocate(main: Flow, sourceFor: (id: Material) => Flow | undefined) {
  const supports: Partial<Record<Material, Flow>> = {};
  const pending = materials.filter((id) => net(main, id) < 0);
  for (let i = 0; i < pending.length; i++) {
    const id = pending[i];
    if (Number(main.make?.[id]) > 0) continue;
    const source = sourceFor(id);
    if (!source || net(source, id) <= 0) return null;
    supports[id] = source;
    for (const input of materials)
      if (net(source, input) < 0 && !pending.includes(input)) pending.push(input);
  }
  const used = (Object.keys(supports) as Material[]).sort();
  const columns = used.map((id) => supports[id]!);
  const rows = materials.map((id) => ({
    coeff: columns.map((flow) => net(flow, id)),
    limit: -net(main, id),
  }));
  const balanced = used.map((id) => rows[materials.indexOf(id)]);
  const feasible = (x: number[] | null): x is number[] =>
    !!x &&
    x.every((value) => value >= -eps) &&
    rows.every((row) => row.coeff.reduce((sum, c, i) => sum + c * x[i], 0) >= row.limit - eps);
  let result = solve(
    balanced.map((row) => row.coeff),
    balanced.map((row) => row.limit),
  );
  if (!feasible(result)) {
    result = null;
    // For singular or surplus cases, enumerate vertices of the small resource system.
    const constraints = [
      ...rows,
      ...used.map((_, i) => ({ coeff: used.map((__, j) => (i === j ? 1 : 0)), limit: 0 })),
    ];
    const pick = (at: number, chosen: typeof constraints) => {
      if (chosen.length === used.length) {
        const x = solve(
          chosen.map((row) => row.coeff),
          chosen.map((row) => row.limit),
        );
        if (
          feasible(x) &&
          (!result || x.reduce((a, b) => a + b, 0) < result.reduce((a, b) => a + b, 0) - eps)
        )
          result = x;
        return;
      }
      for (let i = at; i <= constraints.length - (used.length - chosen.length); i++)
        pick(i + 1, [...chosen, constraints[i]]);
    };
    pick(0, []);
  }
  if (!result) return null;
  const ratio = 1 / (1 + result.reduce((a, b) => a + Math.max(0, b), 0));
  return {
    main: ratio,
    supports: Object.fromEntries(used.map((id, i) => [id, Math.max(0, result![i]) * ratio])) as Rates,
  };
}
