'use strict';
const P=require('./project.cjs'),a=P.args();if(!a.focus)throw Error('Required --focus <CSS selector>; use a new --run');require('./capture.cjs').capture(P.load(a.config),a).then(console.log).catch(e=>{console.error(e.message);process.exitCode=1;});
