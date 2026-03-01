const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, { cors: { origin: "*" } });

const sessions = {};

function genId(prefix, len){
 const chars='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
 let s='';
 for(let i=0;i<len;i++) s+=chars[Math.floor(Math.random()*chars.length)];
 return prefix+s;
}

app.post('/api/session/create', (req,res)=>{
 const sessionId=genId('S',6);
 const token=genId('',8);
 sessions[sessionId]={token,participants:{},samples:[]};
 res.json({sessionId,token});
});

app.get('/api/session/:id/export.csv',(req,res)=>{
 const sess=sessions[req.params.id];
 if(!sess) return res.status(404).send('not found');
 res.setHeader('Content-Type','text/csv');
 res.write('timestamp,participantId,bpm,rr_ms\n');
 sess.samples.forEach(s=>{
  res.write(`${s.ts},${s.participantId},${s.bpm},${s.rr_ms||''}\n`);
 });
 res.end();
});

io.on('connection',socket=>{
 socket.on('hr_sample',data=>{
  const {sessionId,token,participantId,bpm,rr_ms,ts}=data;
  const sess=sessions[sessionId];
  if(!sess||sess.token!==token) return;

  sess.samples.push({ts,participantId,bpm,rr_ms});

  io.emit('participant_state',{
   participantId,
   bpm,
   rr_ms,
   status:'ok'
  });
 });
});

const PORT=process.env.PORT||3000;
server.listen(PORT,()=>console.log("Server running"));
