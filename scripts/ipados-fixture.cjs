'use strict';
// Fixed local infrastructure fixtures, never arbitrary project scripts.
module.exports=function fixture(req,res){
 if(req.method!=='GET'){res.writeHead(405);res.end();return;}
 const common='<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{font:24px system-ui;margin:60px;background:#f5f7fb;color:#173348}button{font:inherit;padding:18px;margin:12px}dialog{border:3px solid #236f80;padding:30px}section{padding:24px;background:#d9eef0}</style>';
 res.setHeader('Content-Type','text/html');
 if(req.url==='/')res.end(common+'<title>iPad Safari automation smoke</title><button id="open" onclick="document.querySelector(\'#modal\').hidden=false">Open test dialog</button><section id="modal" hidden>SMOKE_DIALOG_VISIBLE</section>');
 else if(req.url==='/dialog')res.end(common+'<title>Neutral dialog</title><h1>Neutral dialog</h1><button id="launch" onclick="document.querySelector(\'dialog\').showModal()">Open neutral dialog</button><dialog><h2>Visible neutral dialog</h2><button id="dismiss" onclick="document.querySelector(\'dialog\').close()">Close neutral dialog</button></dialog>');
 else if(req.url==='/accordion')res.end(common+'<title>Neutral disclosure</title><h1>Neutral disclosure</h1><button id="toggle" aria-expanded="false" onclick="const p=document.querySelector(\'#panel\');p.hidden=!p.hidden;this.setAttribute(\'aria-expanded\',!p.hidden)">Toggle neutral details</button><section id="panel" hidden>Visible neutral details</section>');
 else{res.statusCode=404;res.end('Not found');}
};
