/* Presentación de cantidades documentadas en las citas del glosario latino. */
(function(root){
 'use strict';
 const quantity=/[\u0304\u0306]/gu;
 const wordPattern=/(?:[–—−-]\s*)?\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu;
 const words=text=>String(text).replace(/\([^)]*\)|\s+\+[^,]*/gu,'').match(wordPattern)||[];
 const plain=text=>String(text).normalize('NFD').toLowerCase().replace(/\p{M}/gu,'')
  .replace(/æ/g,'ae').replace(/œ/g,'oe');
 const wordKey=text=>plain(text).replace(/v/g,'u').replace(/j/g,'i').replace(/^[–—−-]\s*/u,'-');
 const key=(entry,category)=>category+':'+words(entry).map(wordKey).join(',');
 const clusters=text=>text.normalize('NFD').match(/\P{M}\p{M}*/gu)||[];
 const marks=text=>text.match(quantity)?.join('')||'';
 const vowel=letter=>/^[aeiouy]$/u.test(letter);
 const muteLiquid=/^[pbtdcgkf][lr]$/u;
 const digraph=/^(?:qu|gu|ch|ph|th)$/u;

 function annotatedLetters(word,evidence){
  const letters=clusters(word);
  if(!evidence||wordKey(word)!==wordKey(evidence))return letters;
  const documented=clusters(evidence.replace(/[æÆ]/gu,'ae').replace(/[œŒ]/gu,'oe'));
  let offset=0;
  const aligned=letters.map(letter=>{
   const base=plain(letter);
   const witness=documented[offset];
   offset+=base.length;
   return vowel(base)&&witness&&wordKey(witness)===wordKey(letter)?marks(witness):'';
  });
  // Una cantidad que figura en la cita docente prevalece si hay discrepancia.
  if(letters.some((letter,i)=>marks(letter)&&aligned[i]&&marks(letter)!==aligned[i]))return letters;
  return letters.map((letter,i)=>marks(letter)?letter:letter+aligned[i]);
 }

 function nuclei(letters){
  const base=letters.map(plain),result=[];
  for(let i=0;i<base.length;i++){
   const ch=base[i],next=base[i+1];
   if(ch==='ae'||ch==='oe'){result.push({at:i,end:i+1,diphthong:true});continue}
   if(!vowel(ch)||ch==='u'&&(base[i-1]==='q'||base[i-1]==='g'&&base[i-2]==='n'&&vowel(next)))continue;
   const pair=ch+next;
   const diphthong=['ae','au','oe'].includes(pair)&&!/[\u0304\u0306\u0308]/u.test(letters[i+1]);
   result.push({at:i,end:i+(diphthong?2:1),diphthong});
   if(diphthong)i++;
  }
  return result;
 }

 function presentWord(word,mode,evidence,ligate){
  const prefix=word.match(/^[–—−-]\s*/u)?.[0]||'';
  const letters=annotatedLetters(word.slice(prefix.length),evidence&&evidence.replace(/^[–—−-]\s*/u,''));
  const base=letters.map(plain),syllables=nuclei(letters);
  const keep=new Set();
  for(const [index,nucleus] of syllables.entries()){
   if(nucleus.diphthong)continue;
   const next=syllables[index+1];
   const consonants=base.slice(nucleus.end,next?.at).join('');
   const open=next?(consonants.length<2&&!/[xz]/u.test(consonants)||
    muteLiquid.test(consonants)||digraph.test(consonants)):consonants.length===0;
   if(open)keep.add(nucleus.at);
  }
  const diphthongs=new Map(syllables.filter(nucleus=>nucleus.diphthong).map(nucleus=>[nucleus.at,nucleus]));
  let display=prefix;
  for(let i=0;i<letters.length;i++){
   const nucleus=diphthongs.get(i);
   const pair=base[i]+base[i+1];
   if(nucleus?.end===i+2&&['ae','oe'].includes(pair)){
    const spelling=letters.slice(i,i+2).join('').replace(quantity,'');
    const ligature=ligate(spelling);
    if(ligature!==spelling){display+=ligature;i++;continue}
   }
   const letter=letters[i];
   const variable=letter.includes('\u0304')&&letter.includes('\u0306');
   display+=mode==='ninguna'||mode==='modelo'&&!keep.has(i)||mode==='largas'&&variable?letter.replace(quantity,''):
    mode==='largas'?letter.replace(/\u0306/gu,''):letter;
  }
  return display.normalize('NFC');
 }

 function format(entry,{source=entry,category,mode,evidence={},ligate=text=>text}={}){
  const original=words(source),annotated=evidence[key(source,category)]||[];
  let position=0;
  return String(entry).replace(/\([^)]*\)|\s+\+[^,]*|(?:[–—−-]\s*)?\p{Script=Latin}[\p{Script=Latin}\p{M}]*/gu,part=>{
   if(part.startsWith('(')||part.trimStart().startsWith('+'))return part;
   const i=original.findIndex((form,index)=>index>=position&&wordKey(form)===wordKey(part));
   if(i>=0)position=i+1;
   return presentWord(part,mode,annotated[i],ligate);
  });
 }

 root.ExaminaLatinGlossQuantity={format,key,words,wordKey};
})(typeof window==='undefined'?globalThis:window);
