/*
 * Genera src/data/trophies.json: nombre real y foto del trofeo de cada liga,
 * copa y torneo del simulador de carrera (de TheSportsDB; no descarga imágenes).
 * Solo se acepta una foto si el nombre de la competición coincide con lo
 * esperado: nunca se pone el trofeo de otra. Uso: npm run trofeos
 */
import { writeFile } from 'node:fs/promises';

const S = `https://www.thesportsdb.com/api/v1/json/${process.env.VITE_THESPORTSDB_KEY || '123'}`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** clave: [nombre que se enseña, id probable, lo que debe decir su nombre en la fuente] */
const LIST = {
  'liga:eng.1': ['Premier League', 4328, /english premier league/i], 'liga:eng.2': ['EFL Championship', 4329, /championship/i], 'liga:eng.3': ['League One', 4396, /league 1|league one/i],
  'liga:esp.1': ['LaLiga', 4335, /la liga/i], 'liga:esp.2': ['LaLiga 2', 4400, /la liga 2|segunda/i],
  'liga:ita.1': ['Serie A', 4332, /italian serie a$/i], 'liga:ita.2': ['Serie B', 4394, /serie b/i],
  'liga:ger.1': ['Bundesliga', 4331, /german bundesliga$/i], 'liga:ger.2': ['2. Bundesliga', 4399, /2\. bundesliga/i],
  'liga:fra.1': ['Ligue 1', 4334, /ligue 1/i], 'liga:fra.2': ['Ligue 2', 4401, /ligue 2/i],
  'liga:por.1': ['Primeira Liga', 4344, /primeira/i], 'liga:ned.1': ['Eredivisie', 4337, /eredivisie/i], 'liga:bel.1': ['Pro League', 4338, /belgian pro/i],
  'liga:tur.1': ['Süper Lig', 4339, /turkish super/i], 'liga:sco.1': ['Scottish Premiership', 4330, /scottish prem/i], 'liga:rus.1': ['Premier Liga', 4355, /russian.*premier/i],
  'liga:aut.1': ['Bundesliga (Austria)', 4621, /austrian bundesliga/i], 'liga:den.1': ['Superligaen', 4340, /danish super/i], 'liga:gre.1': ['Super League (Grecia)', 4336, /greek super/i],
  'liga:swe.1': ['Allsvenskan', 4347, /allsvenskan/i], 'liga:nor.1': ['Eliteserien', 4358, /eliteserien/i], 'liga:sui.1': ['Super League (Suiza)', 4675, /swiss super/i],
  'liga:arg.1': ['Liga Profesional', 4406, /argentin.*primera divis/i], 'liga:arg.2': ['Primera Nacional', 4616, /primera b nacional/i], 'liga:arg.3': ['Primera B', 5215, /primera b metro/i],
  'liga:bra.1': ['Brasileirão', 4351, /brazilian serie a/i], 'liga:bra.2': ['Série B', 4404, /serie b/i],
  'liga:uru.1': ['Campeonato Uruguayo', 4432, /uruguayan primera/i], 'liga:chi.1': ['Primera División de Chile', 4627, /chile primera/i], 'liga:col.1': ['Liga BetPlay', 4497, /colombia/i],
  'liga:per.1': ['Liga 1 (Perú)', 4688, /peruvian primera/i], 'liga:ecu.1': ['LigaPro', 4686, /ecuadorian serie a/i], 'liga:par.1': ['Primera de Paraguay', 4687, /paraguayan primera/i],
  'liga:bol.1': ['División Profesional', 4685, /bolivian primera/i], 'liga:ven.1': ['Liga FUTVE', 4513, /venezuela primera/i],
  'liga:mex.1': ['Liga MX', 4350, /mexican.*liga mx|mexican primera/i], 'liga:usa.1': ['MLS Cup', 4346, /major league soccer/i], 'liga:crc.1': ['Liga FPD', 4815, /liga fpd/i],
  'liga:gua.1': ['Liga Nacional de Guatemala', 4817, /guatemala/i], 'liga:hon.1': ['Liga Nacional de Honduras', 4818, /honduras/i],
  'liga:ksa.1': ['Saudi Pro League', 4668, /saudi.*pro/i], 'liga:jpn.1': ['J1 League', 4633, /j1/i], 'liga:chn.1': ['Chinese Super League', 4359, /chinese super/i], 'liga:aus.1': ['A-League', 4356, /a.league/i],

  'copa:GB-ENG': ['FA Cup', 4482, /^fa cup/i], 'copa:ES': ['Copa del Rey', 4483, /copa del rey/i], 'copa:IT': ['Coppa Italia', 4506, /coppa italia$/i], 'copa:DE': ['DFB-Pokal', 4485, /dfb.pokal$/i],
  'copa:FR': ['Coupe de France', 4484, /coupe de france/i], 'copa:PT': ['Taça de Portugal', 4510, /ta[cç]a de portugal/i], 'copa:NL': ['KNVB Beker', 4511, /knvb|dutch.*cup/i], 'copa:BE': ['Copa de Bélgica', 5831, /belgian cup/i],
  'copa:TR': ['Copa de Turquía', 4757, /turkish.*cup|türkiye/i], 'copa:GB-SCT': ['Scottish Cup', 4723, /scottish fa cup/i], 'copa:RU': ['Copa de Rusia', 5193, /russia cup/i], 'copa:AT': ['ÖFB-Cup', 5883, /austrian cup/i],
  'copa:DK': ['DBU Pokalen', 4758, /danish.*cup|dbu/i], 'copa:GR': ['Copa de Grecia', 5830, /greek.*cup/i], 'copa:SE': ['Svenska Cupen', 4756, /svenska cupen/i], 'copa:NO': ['NM Cupen', 5634, /norwegian cupen/i], 'copa:CH': ['Copa de Suiza', 5489, /swiss cup/i],
  'copa:AR': ['Copa Argentina', 4759, /copa argentina/i], 'copa:BR': ['Copa do Brasil', 4725, /copa do brasil|brazil.*cup/i], 'copa:UY': ['Copa Uruguay', 5526, /copa auf uruguay/i], 'copa:CL': ['Copa Chile', 5378, /copa chile/i],
  'copa:CO': ['Copa Colombia', 5183, /copa colombia/i], 'copa:PE': ['Copa de la Liga (Perú)', 5908, /peruvian copa/i], 'copa:EC': ['Copa Ecuador', 5636, /copa ecuador/i], 'copa:PY': ['Copa Paraguay', 5499, /copa paraguay/i],
  'copa:BO': ['Copa Bolivia', 5980, /copa bolivia/i], 'copa:VE': ['Copa Venezuela', 5660, /copa venezuela/i], 'copa:MX': ['Copa MX', 4730, /copa mx/i], 'copa:US': ['U.S. Open Cup', 4733, /us open cup|u\.s\. open/i],
  'copa:CR': ['Copa de Costa Rica', 0, /./], 'copa:GT': ['Copa de Guatemala', 0, /./], 'copa:HN': ['Copa de Honduras', 0, /./],
  'copa:SA': ['King Cup', 5649, /saudi king/i], 'copa:JP': ['Copa del Emperador', 5637, /emperor/i], 'copa:CN': ['Chinese FA Cup', 5525, /china fa cup/i], 'copa:AU': ['Australia Cup', 5180, /australia cup/i],

  'champions:uefa': ['Champions League', 4480, /uefa champions/i], 'champions:conmebol': ['Copa Libertadores', 4501, /copa libertadores$/i], 'champions:concacaf': ['Concacaf Champions Cup', 4721, /concacaf champions/i],
  'champions:afc': ['AFC Champions League', 4719, /afc champions/i], 'champions:caf': ['CAF Champions League', 4720, /caf champions/i], 'champions:ofc': ['OFC Champions League', 0, /./],
  'europa:uefa': ['Europa League', 4481, /europa league/i], 'europa:conmebol': ['Copa Sudamericana', 4724, /sudamericana/i], 'europa:concacaf': ['Leagues Cup', 5281, /leagues cup/i],
  'europa:afc': ['AFC Cup', 4866, /afc cup/i], 'europa:caf': ['Copa Confederación CAF', 4722, /caf confederation/i], 'europa:ofc': ['OFC Cup', 0, /./],
  'continente:uefa': ['Eurocopa', 4502, /european championships|uefa euro/i], 'continente:conmebol': ['Copa América', 4499, /copa america/i], 'continente:concacaf': ['Copa Oro', 4562, /gold cup/i],
  'continente:afc': ['Copa Asia', 4866, /asian cup/i], 'continente:caf': ['Copa África', 4496, /africa cup/i], 'continente:ofc': ['Copa de Naciones OFC', 0, /./],
  'mundial:fifa': ['Copa del Mundo', 4429, /fifa world cup$/i],
};

async function lookup(id) {
  for (let attempt = 0; attempt < 6; attempt++) {
    await sleep(2300);
    const response = await fetch(`${S}/lookupleague.php?id=${id}`, { headers: { 'User-Agent': 'BotinDeGoleo/0.1' } }).catch(() => undefined);
    if (response?.ok) {
      try {
        return (await response.json()).leagues?.[0];
      } catch {
        return undefined;
      }
    }
    await sleep((Number(response?.headers.get('retry-after')) || 70) * 1000 + 3000);
  }
  return undefined;
}

const out = {};
for (const [key, [name, id, expected]] of Object.entries(LIST)) {
  out[key] = { name };
  if (!id) continue;
  const league = await lookup(id);
  const image = league?.strTrophy;
  if (!image || !expected.test(league.strLeague ?? '')) {
    console.log(`sin foto: ${key} (${league?.strLeague ?? '—'})`);
    continue;
  }
  if ((await fetch(`${image}/tiny`, { method: 'HEAD' }).catch(() => undefined))?.ok) out[key].img = image;
  else console.log(`foto rota: ${key}`);
  await writeFile('src/data/trophies.json', `${JSON.stringify(out, null, 1)}\n`);
}
await writeFile('src/data/trophies.json', `${JSON.stringify(out, null, 1)}\n`);
console.log(`Trofeos con foto: ${Object.values(out).filter((x) => x.img).length} de ${Object.keys(out).length}`);
