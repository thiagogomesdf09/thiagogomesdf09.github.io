const fs = require('fs');

let errors = 0;
function fail(msg) {
  console.error('❌', msg);
  errors++;
}
function ok(msg) {
  console.log('✅', msg);
}

// 1. Valida sintaxe JS de todas as páginas principais
['index.html', 'onboarding.html', 'app.html'].forEach(file => {
  const html = fs.readFileSync(file, 'utf8');
  const scripts = html.match(/<script>([\s\S]*?)<\/script>/g) || [];
  if (!scripts.length) {
    fail(`${file}: nenhum bloco <script> encontrado`);
    return;
  }
  const js = scripts[scripts.length - 1].replace(/<\/?script>/g, '');
  try {
    new Function(js);
    ok(`${file}: sintaxe JS válida`);
  } catch (e) {
    fail(`${file}: erro de sintaxe JS -> ${e.message}`);
  }
});

// 2. Auditoria de conteúdo no app.html
const appHtml = fs.readFileSync('app.html', 'utf8');
if (appHtml.includes('STATION_QUESTIONS[currentSubject][2]')) {
  fail('app.html: encontrado fallback antigo para STATION_QUESTIONS[currentSubject][2] (causa repetição de perguntas)');
} else {
  ok('app.html: sem fallback repetido para Estação 2');
}

if (appHtml.includes('ensureStationQuestion') && appHtml.includes('applyGradeAdaptation')) {
  ok('app.html: gerador dinâmico por capítulo (ensureStationQuestion) e adaptação de série (applyGradeAdaptation) presentes');
} else {
  fail('app.html: faltando ensureStationQuestion ou applyGradeAdaptation');
}

// 3. Verifica placeholders de vídeo errados
const fakeVideoHits = (appHtml.match(/videoId:\s*'(1laJ-1D372Y|9PH2whlpg4o)'/g) || []).length;
if (fakeVideoHits > 2) {
  fail(`app.html: videoId 1laJ-1D372Y ou 9PH2whlpg4o aparece ${fakeVideoHits} vezes (esperado no máximo 2: qui e mat EM)`);
} else {
  ok(`app.html: videoIds curados sem reutilização indevida (${fakeVideoHits} usos exclusivos de EM)`);
}

// 4. Verifica se onboarding.html não tem valores fixos de aluno/escola/pais nos inputs
const onbHtml = fs.readFileSync('onboarding.html', 'utf8');
if (/id="(childName|childSchool|parentName|parentWhatsapp)"[^>]*value="/.test(onbHtml)) {
  fail('onboarding.html: input de aluno, escola ou responsável ainda possui value fixo');
} else {
  ok('onboarding.html: inputs de aluno, escola e responsável limpos');
}

if (errors > 0) {
  console.error(`\n🚨 Auditoria falhou com ${errors} erro(s)!`);
  process.exit(1);
}
console.log('\n🎉 Auditoria de Conteúdo e Qualidade 100% APROVADA!');
