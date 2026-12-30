// Pedido 2026-12-29: carta desativada (apagada) na mão, no hover,
// levanta na mesma altura da carta utilizável (jogavel), mas mantém
// a cor escurecida. Causa do clareamento: a regra genérica de hover
// da mão traz filter:none, que vencia o filtro da .apagada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../jogo/css/app.css',
  import.meta.url), 'utf8');
const main = readFileSync(new URL('../jogo/js/main.js',
  import.meta.url), 'utf8');

const FILTRO_APAGADA = 'filter:saturate(.5) brightness(.68)';

test('carta não jogável nasce apagada; jogável, jogavel', () => {
  assert.ok(main.includes(
    "class=\"carta-mao ${jogavel ? 'jogavel' : 'apagada'}"));
  assert.ok(css.includes(`.carta-mao.apagada { ${FILTRO_APAGADA}; }`));
});

test('hover levanta apagada e jogavel pela mesma regra/altura', () => {
  // Desktop: -52px p/ qualquer .carta-mao em hover/seleção, sem
  // regra própria de transform p/ .apagada (que a deixaria mais
  // baixa ou mais alta que a utilizável).
  assert.ok(css.includes(
    '.carta-mao:hover, .carta-mao.selecionada { '
    + 'transform:translateY(-52px); }'));
  // Celular deitado / tela baixa: mesma igualdade, -38px.
  assert.ok(css.includes(
    '.carta-mao:hover, .carta-mao.selecionada {\n'
    + '    transform:translateY(-38px); }'));
  assert.ok(!/\.carta-mao\.apagada:(hover|selecionada)[^{]*\{[^}]*transform/
    .test(css), 'apagada não pode ter altura própria no hover');
  assert.ok(!css.includes('.carta-mao.apagada.selecionada {')
    || !/\.carta-mao\.apagada\.selecionada[^{]*\{[^}]*transform/
      .test(css));
});

test('hover/seleção da apagada mantém a cor escurecida', () => {
  const regra = '.carta-mao.apagada:hover, '
    + '.carta-mao.apagada.selecionada { '
    + `${FILTRO_APAGADA}; }`;
  assert.ok(css.includes(regra),
    'falta regra que preserve o filtro da apagada no hover');
  // Precisa vir depois do filter:none genérico do hover p/ vencer.
  const generico = css.indexOf(
    '.carta-mao:hover, .carta-mao.selecionada { '
    + 'transform:translateY(-52px) scale(1.05);');
  assert.ok(generico >= 0);
  assert.ok(css.indexOf(regra) > generico);
});
