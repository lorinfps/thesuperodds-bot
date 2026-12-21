require('dotenv').config();
const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer-extra');
const Stealth = require('puppeteer-extra-plugin-stealth');
const { Telegraf } = require('telegraf');
puppeteer.use(Stealth());
const BOT_TOKEN = process.env.BOT_TOKEN || 'COLOCA_SEU_TOKEN_AQUI';
const CHAT_ID = process.env.CHAT_ID || '-1005997591459';
const PORT = process.env.PORT || 3000;
const app = express();
app.use(cors());
let cache = {};
let stats = { total: 0, bloqueios: 0, ultima: null };
let bloqueadoAte = {};
const CASAS = [
  { name:"BR365", url:"https://br365.io/sports", grupo:"A" },
  { name:"99play", url:"https://99play.io/sports", grupo:"A" },
  { name:"Stake", url:"https://stake.com/pt/sports/home", grupo:"A" },
  { name:"Riobet", url:"https://riobet.com/pt-br/sport", grupo:"A" },
  { name:"Shuffle", url:"https://shuffle.com/pt/sports?section=featured", grupo:"A" },
  { name:"PlayOnBet", url:"https://playonbet.io/esportes/odds", grupo:"A" },
  { name:"Finta", url:"https://finta.win/", grupo:"A" },
  { name:"Jogou", url:"https://jogou.io/esportes/odds", grupo:"A" },
  { name:"Bingo em Casa", url:"https://bingoemcasa19.com/pt-BR/sb", grupo:"B" },
  { name:"Giro Certo", url:"https://girocerto.io/esportes", grupo:"B" },
  { name:"Farra.bet", url:"https://farra.bet/esportes/odds?esporte=futebol", grupo:"B" },
  { name:"Bota Ficha", url:"https://botaficha.bet/esportes/odds", grupo:"B" },
  { name:"BetBoa", url:"https://betboa.net/esportes", grupo:"B" },
  { name:"Gold Real", url:"https://goldreal.net.br/esportes", grupo:"B" },
  { name:"Bet da Galera", url:"https://betdagalera.io/esportes/odds?lg=ao-vivo", grupo:"B" },
  { name:"Betuno", url:"https://www.betuno.bet/sports", grupo:"B" },
  { name:"Forbet", url:"https://forbet.me/esportes?btag=yumuueww&via=r", grupo:"B" },
  { name:"BetaRobet", url:"https://betarobet.com/sports?ref=2102009", grupo:"B" },
  { name:"Velvet Spin", url:"https://velvetspin.fun/sports", grupo:"C" },
  { name:"Chute da Sorte", url:"https://br-chutedasorte.win/", grupo:"C" },
  { name:"Futamina", url:"https://futamina.com/esportes", grupo:"C" },
  { name:"Jogada 7", url:"https://jogada7.fun/", grupo:"C" },
  { name:"Amazonia Sports", url:"https://www.amazoniasports.net/", grupo:"C" },
  { name:"Betou Clone", url:"https://betou.fun/sports", grupo:"C" },
];
const UAS = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36','Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36'];
const sleep = ms => new Promise(r=>setTimeout(r,ms));
let browser = null;
async function getBrowser(){ if(!browser) browser = await puppeteer.launch({ headless:true, args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage','--disable-blink-features=AutomationControlled'] }); return browser; }
async function extrair(page){ return await page.evaluate(()=>{ const texto = document.body.innerText || ''; const linhas = texto.split('\n').map(l=>l.trim()).filter(Boolean); const out = []; for(let i=0;i<linhas.length;i++){ const l = linhas[i].toLowerCase(); if(l.includes('boost')||l.includes('super odd')||l.includes('turbinada')||l.includes('superodd')){ const bloco = linhas.slice(i,i+5).join(' | '); const odds = [...bloco.matchAll(/\b(\d{1,2}\.\d{2})\b/g)].map(m=>m[1]); if(odds.length>=2){ const sorted = odds.map(Number).sort((a,b)=>a-b); out.push({ jogo: linhas.slice(Math.max(0,i-2),i).join(' ').slice(0,80) || bloco.slice(0,80), normal: sorted[0].toFixed(2), turb: sorted[sorted.length-1].toFixed(2), boost: ((sorted[sorted.length-1]/sorted[0]-1)*100).toFixed(1) }); } else if(odds.length===1){ out.push({ jogo: linhas.slice(Math.max(0,i-2),i).join(' ').slice(0,80), normal:'-', turb: odds[0], boost: null }); } } } if(out.length===0){ const todas = [...texto.matchAll(/\b(\d\.\d{2})\b/g)].slice(0,2).map(m=>m[1]); if(todas.length>=2) out.push({ jogo:'SuperOdd da página', normal:todas[0], turb:todas[1], boost: ((Number(todas[1])/Number(todas[0])-1)*100).toFixed(1) }); } return out.slice(0,3); }); }
async function rasparUma(casa){ if(bloqueadoAte[casa.name] && Date.now()<bloqueadoAte[casa.name]) return; const b = await getBrowser(); const page = await b.newPage(); try{ await page.setUserAgent(UAS[Math.floor(Math.random()*UAS.length)]); await page.setViewport({width:1280,height:800}); await page.goto(casa.url,{waitUntil:'domcontentloaded',timeout:25000}); await sleep(3000+Math.random()*3000); const odds = await extrair(page); cache[casa.name] = { name:casa.name, link:casa.url, odds, updatedAt:new Date().toISOString(), status:'ok' }; stats.total++; console.log(`✅ ${casa.name}`); }catch(e){ if(e.message.includes('403')||e.message.includes('429')||e.message.includes('timeout')){ stats.bloqueios++; bloqueadoAte[casa.name]=Date.now()+15*60*1000; if(cache[casa.name]) cache[casa.name].status='bloqueado_temporario'; } } finally { await page.close().catch(()=>{}); } }
async function rodarGrupo(grupo, delay){ for(const casa of CASAS.filter(c=>c.grupo===grupo)){ await rasparUma(casa); await sleep(delay+Math.random()*5000); } stats.ultima = new Date().toISOString(); }
const bot = new Telegraf(BOT_TOKEN);
function montarMensagem(){ const lista = Object.values(cache); let msg = `🔥 *THESUPERODDS - COMPLETA - 24 CASAS*\n🕐 ${new Date().toLocaleTimeString('pt-BR')} - ${new Date().toLocaleDateString('pt-BR')}\n━━━━━━━━━━━━━━\n\n`; const ordenadas = [...lista].sort((a,b)=> (Number(b.odds[0]?.boost)||0) - (Number(a.odds[0]?.boost)||0)); for(const c of ordenadas){ const o = c.odds[0]; if(!o) continue; const status = c.status==='bloqueado_temporario'?'⏸️':'🟢'; const boostTxt = o.boost ? `+${o.boost}% BOOST` : `SUPERODD`; msg += `${status} *${c.name}* - ${boostTxt}\n🎯 ${o.jogo}\nNormal: ${o.normal} → *Turbinada: ${o.turb}*\n👉 ${c.link}\n\n`; } msg += `━━━━━━━━━━━━━━\n⚠️ Mercado paralelo - sem licença BR após MP 1.394. Teste saque antes de subir valor. 18+`; return msg; }
async function enviarCompleto(){ if(!Object.keys(cache).length) return; const msg = montarMensagem(); try{ if(msg.length>4000){ await bot.telegram.sendMessage(CHAT_ID, msg.slice(0,4000), {parse_mode:'Markdown'}); await bot.telegram.sendMessage(CHAT_ID, msg.slice(4000), {parse_mode:'Markdown'}); } else { await bot.telegram.sendMessage(CHAT_ID, msg, {parse_mode:'Markdown'}); } console.log('📩 Enviado'); }catch(e){ console.log('Erro enviar:', e.message); } }
bot.start((ctx)=>ctx.reply('👋 TheSuperOdds ligado! Vou mandar a lista completa com boost a cada 10 min sozinho. Manda /odds se quiser agora.'));
bot.command('odds', async (ctx)=>{ if(!Object.keys(cache).length) return ctx.reply('🟡 Ainda raspando primeira rodada, espera 1 min'); const msg = montarMensagem(); await ctx.replyWithMarkdown(msg.length>4000?msg.slice(0,4000):msg); if(msg.length>4000) await ctx.replyWithMarkdown(msg.slice(4000)); });
bot.launch().then(()=>console.log('🤖 Bot ON'));
(async()=>{ await rodarGrupo('A',5000); await rodarGrupo('B',8000); await rodarGrupo('C',10000); await enviarCompleto(); })();
setInterval(()=>rodarGrupo('A',5000), 60*1000);
setInterval(()=>rodarGrupo('B',8000), 180*1000);
setInterval(()=>rodarGrupo('C',10000), 300*1000);
setInterval(enviarCompleto, 10*60*1000);
app.get('/api/superodds',(req,res)=>res.json({updatedAt:stats.ultima, total:Object.keys(cache).length, casas:Object.values(cache)}));
app.get('/health',(req,res)=>res.json({ok:true, casas:Object.keys(cache).length}));
app.listen(PORT, ()=>console.log(`🚀 Rodando na porta ${PORT}`));
