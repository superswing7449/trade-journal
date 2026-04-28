const express = require('express');
const Database = require('better-sqlite3');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3001;
const DB_PATH = process.env.DB_PATH || '/data/trades.db';

const dataDir = path.dirname(DB_PATH);
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

const db = new Database(DB_PATH);

db.exec(`
  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    color TEXT DEFAULT '#00d4aa',
    notes TEXT DEFAULT '',
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );
  CREATE TABLE IF NOT EXISTS trades (
    id INTEGER PRIMARY KEY,
    accountId TEXT, symbol TEXT, date TEXT, direction TEXT,
    asset TEXT, entry REAL, exit REAL, size REAL, sl REAL, tp REAL,
    outcome TEXT, pnl REAL, beforeNote TEXT, afterNote TEXT,
    beforeImg TEXT, afterImg TEXT, emotionBefore TEXT, emotionAfter TEXT,
    rating TEXT, strategy TEXT,
    created_at INTEGER DEFAULT (strftime('%s','now'))
  );
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY, value TEXT
  );
`);

const accountCount = db.prepare('SELECT COUNT(*) as c FROM accounts').get();
if (accountCount.c === 0)
  db.prepare("INSERT INTO accounts (id,name,color,notes) VALUES (?,?,?,?)").run('default','Main Account','#00d4aa','');

app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.static(path.join(__dirname, '../frontend')));

// Accounts
app.get('/api/accounts', (req, res) => res.json(db.prepare('SELECT * FROM accounts ORDER BY created_at').all()));
app.post('/api/accounts', (req, res) => { const {id,name,color,notes}=req.body; db.prepare('INSERT OR REPLACE INTO accounts (id,name,color,notes) VALUES (?,?,?,?)').run(id,name,color||'#00d4aa',notes||''); res.json({ok:true}); });
app.put('/api/accounts/:id', (req, res) => { const {name,color,notes}=req.body; db.prepare('UPDATE accounts SET name=?,color=?,notes=? WHERE id=?').run(name,color,notes||'',req.params.id); res.json({ok:true}); });
app.delete('/api/accounts/:id', (req, res) => { db.prepare('DELETE FROM accounts WHERE id=?').run(req.params.id); res.json({ok:true}); });

// Trades
app.get('/api/trades', (req, res) => res.json(db.prepare('SELECT * FROM trades ORDER BY created_at').all()));
app.post('/api/trades', (req, res) => {
  const t=req.body;
  db.prepare(`INSERT INTO trades (id,accountId,symbol,date,direction,asset,entry,exit,size,sl,tp,outcome,pnl,beforeNote,afterNote,beforeImg,afterImg,emotionBefore,emotionAfter,rating,strategy)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(t.id,t.accountId,t.symbol,t.date,t.direction,t.asset,t.entry,t.exit,t.size,t.sl,t.tp,t.outcome,t.pnl,t.beforeNote,t.afterNote,t.beforeImg,t.afterImg,t.emotionBefore,t.emotionAfter,t.rating,t.strategy);
  res.json({ok:true});
});
app.put('/api/trades/:id', (req, res) => {
  const t=req.body;
  db.prepare(`UPDATE trades SET accountId=?,symbol=?,date=?,direction=?,asset=?,entry=?,exit=?,size=?,sl=?,tp=?,outcome=?,pnl=?,beforeNote=?,afterNote=?,beforeImg=?,afterImg=?,emotionBefore=?,emotionAfter=?,rating=?,strategy=? WHERE id=?`).run(t.accountId,t.symbol,t.date,t.direction,t.asset,t.entry,t.exit,t.size,t.sl,t.tp,t.outcome,t.pnl,t.beforeNote,t.afterNote,t.beforeImg,t.afterImg,t.emotionBefore,t.emotionAfter,t.rating,t.strategy,req.params.id);
  res.json({ok:true});
});
app.delete('/api/trades/:id', (req, res) => { db.prepare('DELETE FROM trades WHERE id=?').run(req.params.id); res.json({ok:true}); });

// Bulk import
app.post('/api/import', (req, res) => {
  const {trades:tt,accounts:aa}=req.body;
  const insA=db.prepare('INSERT OR REPLACE INTO accounts (id,name,color,notes) VALUES (?,?,?,?)');
  const insT=db.prepare(`INSERT OR REPLACE INTO trades (id,accountId,symbol,date,direction,asset,entry,exit,size,sl,tp,outcome,pnl,beforeNote,afterNote,beforeImg,afterImg,emotionBefore,emotionAfter,rating,strategy)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
  db.transaction(()=>{
    (aa||[]).forEach(a=>insA.run(a.id,a.name,a.color||'#00d4aa',a.notes||''));
    (tt||[]).forEach(t=>insT.run(t.id,t.accountId||'default',t.symbol,t.date,t.direction,t.asset,t.entry,t.exit,t.size,t.sl,t.tp,t.outcome,t.pnl,t.beforeNote,t.afterNote,t.beforeImg,t.afterImg,t.emotionBefore,t.emotionAfter,t.rating,t.strategy));
  })();
  res.json({ok:true,trades:tt?.length||0,accounts:aa?.length||0});
});

// Settings
app.get('/api/settings', (req, res) => { const rows=db.prepare('SELECT * FROM settings').all(); const o={}; rows.forEach(r=>o[r.key]=r.value); res.json(o); });
app.post('/api/settings', (req, res) => { const u=db.prepare('INSERT OR REPLACE INTO settings (key,value) VALUES (?,?)'); Object.entries(req.body).forEach(([k,v])=>u.run(k,String(v))); res.json({ok:true}); });

app.get('*', (req, res) => res.sendFile(path.join(__dirname,'../frontend/index.html')));

app.listen(PORT,'0.0.0.0',()=>console.log(`Trade Journal API on port ${PORT}`));