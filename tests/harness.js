// Mini-harnais de test sans dépendance : fonctionne sous Node (tests/run.mjs) et dans le navigateur (tests/index.html).
const cases = [];
export function test(name, fn) { cases.push({ name, fn }); }

export const assert = {
  ok(v, msg = 'valeur attendue vraie') { if (!v) throw new Error(msg); },
  equal(a, b, msg) { if (a !== b) throw new Error(msg ?? `attendu ${JSON.stringify(b)}, obtenu ${JSON.stringify(a)}`); },
  deepEqual(a, b, msg) {
    const ja = JSON.stringify(a), jb = JSON.stringify(b);
    if (ja !== jb) throw new Error(msg ?? `attendu ${jb}, obtenu ${ja}`);
  },
  throws(fn, msg = 'une erreur était attendue') { try { fn(); } catch { return; } throw new Error(msg); },
};

export async function runAll(log = console.log) {
  let pass = 0, fail = 0;
  const failures = [];
  for (const c of cases) {
    try { await c.fn(); pass++; log(`  ✓ ${c.name}`); }
    catch (e) { fail++; failures.push({ name: c.name, error: e }); log(`  ✗ ${c.name}\n      ${e.message}`); }
  }
  log(`\n${pass} réussi(s), ${fail} échec(s) sur ${cases.length}`);
  return { pass, fail, total: cases.length, failures };
}
