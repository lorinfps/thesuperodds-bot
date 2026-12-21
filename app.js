require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Telegraf } = require('telegraf');
const BOT_TOKEN = process.env.BOT_TOKEN || 'COLOCA_SEU_TOKEN_AQUI';
const CHAT_ID = process.env.CHAT_ID || '-1005997591459';
const PORT = process.env.PORT || 3000;
const app = express();
app.use(cors());
let cache = {};
let stats = { total: 0, ultima: null };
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
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function rasparUma(casa){
  try{
    const res = await fetch(casa.url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/122.0.0.0 Safari/537.36' } });
    const html = await res.text();
    const texto = html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
    const linhas = texto.split(' ').filter(Boolean);
    // procura odds perto de boost/super
    let odds = [];
    const todasOdds = [...texto.matchAll(/\b(\d{1,2}\.\d{2})\b/g)].map(m=>m[1]).filter(o=>parseFloat(o)>=1.2 && parseFloat(o)<=50);
    if(todasOdds.length>=2){
      const sorted = todasOdds.slice(0,5).map(Number).sort((a,b)=>a-b);
      odds.push({ jogo: texto.slice(texto.toLowerCase().indexOf('boost')>0?texto.toLowerCase().indexOf('boost')-50:0, texto.toLowerCase().indexOf('boost')+80) || 'SuperOdd da página', normal: sorted[0].toFixed(2), turb: sorted[sorted.length-1].toFixed(2), boost: ((sorted[sorted.length-1]/sorted[0]-1)*100).toFixed(1) });
    } else if(todasOdds.length===1){
      odds.push({ jogo:'SuperOdd da página', normal:'-', turb:todasOdds[0], boost:null });
    } else {
      odds.push({ jogo:'Site abriu mas sem odd visível - clica no link', normal:'-', turb:'-', boost:null });
    }
    cache[casa.name] = { name:casa.name, link:casa.url, odds, updatedAt:new Date().toISOString(), status:'ok' };
    console.log(`✅ ${casa.name}`);
  }catch(e){ console.log(`⚠️ ${casa.name} erro:`, e.message.slice(0,80)); if(cache[casa.name]) cache[casa.name].status='bloqueado_temporario'; }
}
async function rodarGrupo(grupo, delay){ for(const casa of CASAS.filter(c=>c.grupo===grupo)){ await rasparUma(casa); await sleep(delay); } stats.ultima = new Date().toISOString(); }
const bot = new Telegraf(BOT_TOKEN);
function montarMensagem(){ const lista = Object.values(cache); let msg = `🔥 *THESUPERODDS - COMPLETA - 24 CASAS*\n🕐 ${new Date().toLocaleTimeString('pt-BR')} - ${new Date().toLocaleDateString('pt-BR')}\n━━━━━━━━━━━━━━\n\n`; const ordenadas = [...lista].sort((a,b)=> (Number(b.odds[0]?.boost)||0) - (Number(a.odds[0]?.boost)||0)); for(const c of ordenadas){ const o = c.odds[0]; if(!o) continue; const status = c.status==='bloqueado_temporario'?'⏸️':'🟢'; const boostTxt = o.boost ? `+${o.boost}% BOOST` : `SUPERODD`; msg += `${status} *${c.name}* - ${boostTxt}\n🎯 ${o.jogo}\nNormal: ${o.normal} → *Turbinada: ${o.turb}*\n👉 ${c.link}\n\n`; } msg += `━━━━━━━━━━━━━━\n⚠️ Mercado paralelo - sem licença BR após MP 1.394. Teste saque antes de subir valor. 18+`; return msg; }
async function enviarCompleto(){ if(!Object.keys(cache).length) return; const msg = montarMensagem(); try{ if(msg.length>4000){ await bot.telegram.sendMessage(CHAT_ID, msg.slice(0,4000), {parse_mode:'Markdown'}); await bot.telegram.sendMessage(CHAT_ID, msg.slice(4000), {parse_mode:'Markdown'}); } else { await bot.telegram.sendMessage(CHAT_ID, msg, {parse_mode:'Markdown'}); } console.log('📩 Enviado'); }catch(e){ console.log('Erro enviar:', e.message); } }
bot.start((ctx)=>ctx.reply('👋 TheSuperOdds ligado! Vou mandar a lista completa com boost a cada 10 min sozinho. Manda /odds se quiser agora.'));
bot.command('odds', async (ctx)=>{ if(!Object.keys(cache).length) return ctx.reply('🟡 Ainda raspando primeira rodada, espera 1 min'); const msg = montarMensagem(); await ctx.replyWithMarkdown(msg.length>4000?msg.slice(0,4000):msg); if(msg.length>4000) await ctx.replyWithMarkdown(msg.slice(4000)); });
bot.launch().then(()=>console.log('🤖 Bot ON'));
(async()=>{ await rodarGrupo('A',3000); await rodarGrupo('B',3000); await rodarGrupo('C',3000); await enviarCompleto(); })();
setInterval(()=>rodarGrupo('A',3000), 60*1000);
setInterval(()=>rodarGrupo('B',3000), 180*1000);
setInterval(()=>rodarGrupo('C',3000), 300*1000);
setInterval(enviarCompleto, 10*60*1000);
app.get('/api/superodds',(req,res)=>res.json({updatedAt:stats.ultima, total:Object.keys(cache).length, casas:Object.values(cache)}));
app.get('/health',(req,res)=>res.json({ok:true, casas:Object.keys(cache).length}));
app.listen(PORT, ()=>console.log(`🚀 Rodando na porta ${PORT}`));
