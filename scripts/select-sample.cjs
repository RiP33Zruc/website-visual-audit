'use strict';
// Reuse the read-only HTML feature inventory; a human/agent then approves template coverage.
const P=require('./project.cjs');require('./inventory.cjs')(P.args()).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1;});
