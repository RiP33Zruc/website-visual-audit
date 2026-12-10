'use strict';
const P=require('./project.cjs');require('./safari-batch.cjs')(P.args()).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1;});
