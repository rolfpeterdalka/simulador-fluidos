# Protocolo SFIO 1 — módulo de E/S pela porta serial

Protocolo aberto definido para este programa (especificação 13.4, decisão D157). Qualquer placa com porta serial (USB-serial, Bluetooth-serial ou serial física) pode ser um módulo de E/S se responder como descrito aqui. O protocolo não segue nem imita o de nenhum fabricante.

## Ligação

- 115200 bit/s, 8 bits de dados, sem paridade, 1 bit de parada (8N1), sem controle de fluxo.
- Texto ASCII, uma mensagem por linha, terminada em LF (`\n`). Um CR antes do LF é aceito e ignorado.
- Linhas de até 256 caracteres. Campos separados por um ou mais espaços.
- Números decimais; o valor de um byte digital vai em hexadecimal com dois dígitos.
- Módulos, bytes e canais contados a partir de 0 no fio. A opção "Numerar portas a partir de 1" (Opções > Geral) só muda o que o usuário digita nos componentes; o programa subtrai 1 antes de mandar.

## Pedidos do programa

| Pedido | Significado | Resposta |
|---|---|---|
| `?` | Identificação | `SFIO v n d a` |
| `DI m b` | Ler o byte de entradas digitais `b` do módulo `m` | `DI m b hh` |
| `DO m b hh` | Escrever `hh` (hexadecimal) no byte de saídas digitais `b` do módulo `m` | nenhuma (ou `ERR …`) |
| `AI m` | Ler as entradas analógicas do módulo `m` | `AI m mv0 mv1 …` |
| `AO m c mv` | Escrever `mv` milivolts na saída analógica `c` (0 ou 1) do módulo `m` | nenhuma (ou `ERR …`) |

Respostas do módulo:

- `SFIO v n d a`: versão do protocolo (`1`), número de módulos na placa, bytes digitais por módulo e entradas analógicas por módulo.
- `DI m b hh`: o byte lido, bit 0 = entrada 0.
- `AI m mv0 mv1 …`: até quatro valores inteiros em milivolts, com sinal (−10000 a 10000).
- `OK`: aceita e ignorada pelo programa (o módulo pode confirmar as escritas, se quiser).
- `ERR texto`: pedido não entendido ou fora da faixa; responde ao pedido pendente mais antigo.

Linhas que não seguem esse formato são ignoradas.

## Comportamento do programa

- **Procura**: na partida da simulação, se há componentes de E/S nas páginas, o programa abre as portas já liberadas e manda `?`. A primeira que responder `SFIO` com versão 1 é usada. No navegador e no aplicativo, a porta precisa ser escolhida uma vez em Simulação > Entradas > Módulo de E/S (o sistema só libera portas com um gesto do usuário).
- **Sem módulo**: aviso na lista da simulação; a simulação segue sem E/S e não procura mais até a próxima partida (13.4).
- **Saídas**: a cada quadro da simulação, para cada componente de saída, o valor é mandado só quando muda (digital: o byte inteiro; analógica: variação de 5 mV ou mais). Saídas analógicas são limitadas a ±10 V; a faixa 0 a 10 V é aplicada pelo próprio componente.
- **Entradas**: lidas a cada 50 ms com a simulação em execução, um pedido por vez, esperando até 500 ms pela resposta. Os valores entram na simulação como eventos externos, sem mudar o documento.
- **Queda**: se a leitura da porta termina (cabo tirado), aviso único; a simulação continua e o programa tenta religar a cada 2 s pelas portas liberadas. Ao religar, todas as saídas são mandadas de novo.
- **Parada**: ao parar a simulação, os bytes de saída digital usados vão a 0.

## Componentes

| Classe | Uso | Parâmetros lidos |
|---|---|---|
| Porta de entrada digital | 8 entradas: um byte `DI` | `EZP_COM`, `EZP_COM_AUTO`, `EZP_MOD`, `EZP_BYTE` |
| Porta de saída digital | 8 saídas: um byte `DO` | os mesmos |
| Porta de entrada analógica | 4 entradas: `AI` | `EZP_COM`, `EZP_COM_AUTO`, `EZP_MOD` |
| Porta de saída analógica | 2 saídas: `AO` canais 0 e 1 | os mesmos |

`EZP_COM` = 0 ou `EZP_COM_AUTO` ≠ 0: qualquer porta com módulo. Um número de porta explícito fica registrado, mas no navegador a escolha da porta é sempre a do diálogo do sistema.

## Exemplo de sessão

```
→ ?
← SFIO 1 1 1 4
→ DO 0 0 81
→ DI 0 0
← DI 0 0 3c
→ AI 0
← AI 0 1500 -250 0 0
```

## Limitação conhecida

O indicador de conexão do símbolo (cores "ligado" e "sem ligação") depende de uma saída do modelo no núcleo, que hoje fica sempre em "sem ligação"; o estado real aparece no botão Módulo de E/S (marcado quando ligado) e nos avisos da simulação.
