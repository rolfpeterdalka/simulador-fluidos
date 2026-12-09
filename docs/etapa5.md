# Etapa 5: conformidade com os testes de aceitação

O levantamento foi feito em 2026-12-09, depois da aprovação da etapa 4. As instruções de trabalho terminam na etapa 4. Do que a especificação pede, sobram apenas três tipos de item:

- os que ela mesma deixa fora do escopo (22.3): as licenças e as mensagens em sala de aula (7.6) e o OPC clássico e o DDE (13.3);
- a revisão dos "Modelos propostos" pela equipe, com ensaios próprios (22.2);
- os testes de aceitação da seção 21 que ainda não têm teste automático.

Esta etapa cobre o último grupo.

## Situação da seção 21

Cada caso das seções 21.1 a 21.14 já tem teste automático, com os valores da especificação. Os testes do núcleo estão em `core/acceptance/tests/` e nos testes de unidade de `core/models/`; os do GRAFCET, em `packages/grafcet/test/` e `apps/desktop/test/grafcet.test.ts`.

Na 21.15, os casos 1 a 5 já tinham teste automático. Faltavam:

- [x] 21.15.6: ao parar a simulação, chaves e válvulas voltam à posição normal e os componentes de ajuste ficam com o valor deixado (8.6). Teste em `apps/desktop/test/sim-loop.test.ts`.
- [x] 21.15.7: com câmera lenta 10, um segundo simulado dura 10 s de relógio, com tolerância de 2 %. Teste no mesmo arquivo.

Na 21.16, nada tinha sido medido:

- [x] Um circuito eletropneumático de 100 componentes, com quatro cilindros em sequência, sustenta 100 % do tempo real (8.3, 18.5).
- [x] Uma página de 300 componentes abre em menos de 2 s.
- [x] O modelo dessa página é construído em menos de 3 s.

Nenhuma meta pediu otimização. Os testes estão em `apps/desktop/test/performance.test.ts` (D163). Valores medidos em 2026-12-09 neste computador:

| Medida | Meta | Sozinho | Com a suíte inteira em paralelo |
|---|---|---|---|
| 30 s simulados do circuito de 100 componentes | 100 % do tempo real | 2600 % (1,14 s) | 1500 % (2,0 s) |
| Pior segundo simulado | até 1 s de relógio | — | 118 ms |
| Abrir a página de 300 componentes e 330 linhas | < 2 s | 33 ms | 64 ms |
| Pintar essa página (navegador) | — | 13 ms | — |
| Modelo pronto: verificação, tradução, núcleo e montagem | < 3 s | 85 ms | 136 ms |

O circuito faz a sequência A+ B+ C+ D+ e recua, em ciclo: são 9 ciclos em 20 s simulados.

## Fora da etapa

- 7.6 e 13.3: fora do escopo (22.3).
- 22.2: a revisão dos modelos propostos pede ensaios da equipe. Cada um está marcado **Modelo proposto** em `docs/decisoes.md`.
