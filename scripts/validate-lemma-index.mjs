import {readApprovedIndex} from './lemma-index-maintenance.mjs';

const {data}=await readApprovedIndex();
console.log('Índice docente autorizado. SHA-256, procedencia, estructura y lecturas cotejadas verificados.');
console.log(data.rows.lat.length+' lecturas latinas y '+data.rows.grc.length+' griegas.');
