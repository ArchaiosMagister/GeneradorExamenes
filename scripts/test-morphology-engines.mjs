import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readMorphology} from './morphology-assets.mjs';

const require=createRequire(import.meta.url);
const {createReader}=require('../morphology-engine.js');
const {LemCore}=require('../vendor/morphology/latin/latin.js');
const {GreekCore}=require('../vendor/morphology/greek/greek.js');
const latin=createReader('Collatinus',path=>readMorphology('latin',path),{LatinCore:LemCore});
const greek=createReader('Eulexis',path=>readMorphology('greek',path),{GreekCore});
const cases=[
 [latin,[
  [/^amo, amavi, amatum \(1ª\)$/u,'amet','amarem','amaverim','amavissem','amer','amarer','amatus sim','amatae essent'],
  [/^oppugno, oppugnavi, oppugnatum \(1ª\)$/u,'oppugnant','oppugnent','oppugnarent','oppugnaverint','oppugnatus iam erat'],
  [/^mitto, misi, missum \(3ª\)$/u,'mitteretur','miserim','misissem','mittatur'],
  [/^capio, cepi, captum \(mx\.\)$/u,'caperentur','ceperim','cepissem'],
  [/^duco, duxi, ductum \(3ª\)$/u,'duxissent'],
  [/^sum, fui – \(irr\.\)$/u,'sim','essem','essetis','fuerim','fuissem'],
  [/^audeo, ausus sum \(2ª\)$/u,'auderem','ausus sim','ausi essent'],
  [/^proficiscor, profectus sum \(3ª\)$/u,'proficiscar','proficiscerer','profectus sim','profectae essent'],
  [/^loquor, locutus sum \(3ª\)$/u,'loqui','loquere','locuti erunt'],
  [/^scribo, scripsi, scriptum \(3ª\)$/u,'scribito','scribere','scripturum esse'],
  [/^fero, tuli, latum \(irr\.\)$/u,'tulisset','latum iri','noli ferre','ferrentur'],
  [/^possum, potui – \(irr\.\)$/u,'possem','potuerim','potuissem'],
  [/^rescribo,/u,'rescripserant'],
  [/^dissimulo,/u,'dissimulavisset'],
  [/^flagito,/u,'flagitaverint'],
  [/^abrogo,/u,'abrogarent'],
  [/^video,/u,'viderique'],
  [/^scio,/u,'scienturne'],
  [/^coepi, coeptum \(irr\.\)$/u,'cœpisset'],
  [/^memini – \(irr\.\)$/u,'meminisse','meminisset'],
  [/^odi – \(irr\.\)$/u,'oderit'],
  [/^aequor, aequoris \(n\.\)$/u,'æquoribus'],
  [/^decerno,/u,'decretum']
 ]],
 [greek,[
  [/^λαμβάνω/u,'ἔλαβον','λάβω','λαβέ','λαβεῖν','λαβών','λαβέσθαι'],
  [/^δίδωμι/u,'ἐδίδοσαν','δῶμεν','δοίη','δός','δοῦναι','δεδώκασιν','δεδόσθαι'],
  [/^τίθημι/u,'τεθείη','τέθειμαι','τιθεῖσιν'],
  [/^ἵστημι/u,'ἔστην','στῆναι','ἕστηκα'],
  [/^ἔρχομαι/u,'ἦλθον','ἐληλύθει'],
  [/^οἶδα/u,'οἶδα','ᾔδει','εἰδείην'],
  [/^γιγνώσκω/u,'ἔγνωσαν','γνῶναι'],
  [/^φέρω/u,'οἰσόμενος','φερόμενος','ἐνεγκεῖν'],
  [/^εἶπον/u,'εἶπον','εἴποιμι','εἰπέ'],
  [/^ἐπαινέω/u,'ἐπαινεῖ'],
  [/^ποιέω/u,'ἐποίουν'],
  [/^τιμάω/u,'τιμῷεν'],
  [/^δηλόω/u,'δηλοῦτε'],
  [/^ἀφικνέομαι/u,'ἀφικέσθαι','ἀφῖκτο'],
  [/^ἐθέλω/u,'ἠθέλησα'],
  [/^βούλομαι/u,'βούλοιντο'],
  [/^κλίνω/u,'κέκλισαι'],
  [/^παιδεύω/u,'πεπαιδευμένοι εἰσίν','πεπαιδευμένος ἦν'],
  [/^γράφω/u,'εἰσὶ γεγραμμένοι','γεγραφώς ἔσται','γεγραμμένοι γὰρ εἰσίν'],
  [/^λύω/u,'λελυκὼς ἦν'],
  [/^ἀλώπηξ/u,'ἀλώπεκος'],
  [/^κροκόδειλος/u,'κροκόδειλον'],
  [/^ἀπολείπω/u,'ἀπολιπεῖν'],
  [/^ὁράω/u,'ὁρῶμεν','ὤφθην'],
  [/^ἐσθίω/u,'ἔφαγον','φαγεῖν'],
  [/^θρίξ/u,'θριξί'],
  [/^σιγάω/u,'σεσιγηκώς']
 ]]
];
let count=0;
for(const [reader,sets] of cases){
 for(const [citation,...forms] of sets)for(const form of forms){
  const found=(await reader.query(form)).filter(reading=>reading.exact);
  assert(found.some(reading=>citation.test(reading.citation)),form+' → '+found.map(row=>row.citation).join(' / '));
  assert(found.every(reading=>reading.formes.length&&!reading.trad));
  count++;
 }
}
const heads=async(reader,word)=>(await reader.query(word)).filter(x=>x.exact).map(x=>x.lemme);
assert.deepEqual(new Set(await heads(latin,'est')),new Set(['sum','edo']));
assert.deepEqual(new Set(await heads(latin,'essem')),new Set(['sum','edo']));
assert.deepEqual(await heads(latin,'fuissem'),['sum']);
assert.deepEqual(new Set(await heads(latin,'ceciderant')),new Set(['cado','caedo']));
assert.deepEqual(new Set(await heads(latin,'profectus sum')),new Set(['proficio','proficiscor']));
assert.deepEqual(new Set(await heads(greek,'ἐποίουν')),new Set(['ποιέω','ποιόω']));
assert((await greek.query('ἔλαβον')).some(x=>x.formes.some(f=>f.morpho.includes('1ª pers.'))&&
 x.formes.some(f=>f.morpho.includes('3ª pers.'))));
assert.deepEqual(await heads(greek,'εἷς'),['εἷς']);
assert.deepEqual(await heads(greek,'εἰς'),['εἰς']);
assert.deepEqual(await heads(greek,'ἄλλα'),['ἄλλος']);
assert(!(await heads(latin,'odias')).includes('odi'));
for(const word of ['qzxvax','puella est','amatus sunt','amatae sim','oppugnatus iam erant',
 'oppugnatus hostis erat','memino','coepias','amaviæ','λόγος','amet!'])
 assert.deepEqual(await heads(latin,word),[],word+' no debería producir un análisis');
for(const word of ['ξξφφψψ','ἁλώπεκος','ὥρος','πεπαιδευμένος εἰσίν','λόγος ἐστί','ἔφαγoν','τίς!'])
 assert.deepEqual(await heads(greek,word),[],word+' no debería producir un análisis exacto');
const answers=await latin.query([
 {words:['Puella','laeta','est'],index:2,plainClause:true},
 {words:['Panem','est'],index:1,plainClause:true},
 {words:['Est'],index:0,plainClause:true}
]);
assert.deepEqual(answers.map(result=>result.winner?.lemme||null),['sum','edo',null]);
console.log(count+' positivos bilingües con motores reales, más homógrafos, concordancias y falsos positivos.');

// Los tres infinitivos de César tienen también lecturas pasivas válidas.
{
 const words='Caesar primis diebus castra magnis operibus munire et ex finitimis municipiis frumentum comportare reliquasque copias exspectare instituit'.split(' ');
 const query=words.flatMap((w,index)=>['munire','comportare','exspectare'].includes(w)?[{words,index,plainClause:true}]:[]);
 const results=await latin.query(query);
 assert.deepEqual(results.map(r=>r.winner?.lemme),['munio','comporto','exspecto']);
 for(const {winner} of results){
  assert.equal(winner.indMorph,'infinitivo de presente activo');
  assert(winner.formes.some(f=>f.morpho.includes('pasivo')));
 }
 const [alone]=await latin.query([{words:['comportare'],index:0,plainClause:true}]);
 assert(!alone.winner.infinitiveEvidence,'Una consulta aislada no hereda la decisión contextual');
}
{
 const [post]=await latin.query([{words:['Caesar','constituit','frumentum','comportare'],index:3,plainClause:true}]);
 assert.equal(post.winner.indMorph,'infinitivo de presente activo');
 const [afterArticle,afterPrep]=await greek.query([
   {words:['τῆς','Ἀθηνᾶς'],index:1,adjacent:true},
   {words:['ἐν','ἀρχῇ'],index:1,adjacent:true}]);
 assert.match(afterArticle.winner.indMorph,/genitivo femenino singular/);
 assert.match(afterPrep.winner.indMorph,/dativo femenino singular/);
 assert.equal(afterPrep.winner.caseEvidence.governor,'ἐν');
}
