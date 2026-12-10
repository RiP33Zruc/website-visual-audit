'use strict';
const P=require('./project.cjs');require('./safari-batch.cjs')({...P.args(),mode:'focused'}).then(r=>{console.log(r);if(r.failures)process.exitCode=1;}).catch(e=>{console.error(e.message);process.exitCode=1;});
