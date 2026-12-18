// Lanceur Node : node tests/run.mjs   (Node 18 ou plus, aucune installation)
import { runAll } from './harness.js';
import './unit/draw.test.js';
import './unit/engine.test.js';
import './unit/properties.test.js';
import './unit/validator.test.js';
import './unit/roster.test.js';
import './unit/storage.test.js';
import './unit/grandpari.test.js';
import './unit/scene.test.js';
import './unit/relais.test.js';
import './unit/duel.test.js';
import './unit/fauteuil.test.js';
import './unit/csv.test.js';
import './unit/options.test.js';
import './unit/stats.test.js';
import './unit/categories.test.js';
import './unit/tools.test.js'; // Node uniquement (lit des fichiers)

const r = await runAll();
if (r.fail) process.exit(1);
