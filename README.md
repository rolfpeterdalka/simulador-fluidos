# Simulador de circuitos fluídicos, elétricos e digitais

Simulador didático de circuitos pneumáticos, hidráulicos, elétricos, eletrônicos, digitais e GRAFCET, com editor de esquemas e simulação em tempo real. É uma escrita do zero a partir de `docs/spec/especificacao-simulador-fluidos.md` (seções 0 a 22) e do catálogo `docs/spec/anexo-a-catalogo-componentes.md`.

## Estado

- **Etapa 1**: núcleo (integrador de DAE com eventos, seção 18), formatos de arquivo e modelo do documento (seção 19), catálogo e unidades, ponte WebAssembly.
- **Etapa 2**: modelos das classes do núcleo mínimo (pneumática, hidráulica, elétrica, eletrônica, digital).
- **Etapa 3**: interface e editor (seções 4 e 5), simulação e instrumentos (8 e 9), acoplamentos, falhas e GRAFCET (10 a 12), projeto e opções; aplicativo de desktop para Windows (D112).

## Requisitos

- Node.js 24 ou mais novo (roda TypeScript direto).
- Rust estável, via rustup. O `rust-toolchain.toml` instala o alvo `wasm32-unknown-unknown`.

## Uso

```
npm install
npm run check         # tipos, testes TypeScript e testes do núcleo
npm run build:wasm    # gera packages/sim/wasm/sf_core.wasm (habilita os testes do núcleo em WebAssembly)
npm run dev           # a interface no navegador, em http://localhost:5173
npm run dist:desktop  # instalador do Windows em apps/desktop/release
```

Instalador pronto para baixar: https://github.com/rolfpeterdalka/simulador-fluidos/releases/latest. O instalador não é assinado (D164). Ao abri-lo, o Windows pode mostrar o aviso de aplicativo não reconhecido. Para instalar, clique em "Mais informações" e depois em "Executar assim mesmo".

Versão de navegador: https://rolfpeterdalka.github.io/simulador-fluidos/ (publicada a cada envio para `main`).

## Documentação

- `docs/instalacao.md`: como instalar o programa no computador (para quem vai usar).
- `docs/arquitetura.md`: camadas, como escrever um componente, onde mudar o quê.
- `docs/decisoes.md`: decisões tomadas, com referência às seções da especificação.
