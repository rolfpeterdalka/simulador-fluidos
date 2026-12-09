/**
 * Ajuda própria (7.5, D153): tópicos escritos para este programa, em HTML
 * simples, mais os gerados (um por classe de componente, com conectores e
 * parâmetros do catálogo; a lista dos atalhos atuais). O F1 abre o tópico do
 * diálogo aberto, do componente escolhido ou o início.
 */
import { allEntries, type ClassInfo, getClass } from '@sf/catalog';
import { familyDescription } from '../didactic/descriptions.ts';

export interface HelpTopic {
  id: string;
  title: string;
  /** HTML (só os elementos simples: p, h3, ul, li, b, code, table). */
  html: string;
  /** Tópico pai no índice. */
  parent?: string;
}

const T = (id: string, title: string, html: string, parent?: string): HelpTopic => ({ id, title, html, ...(parent ? { parent } : {}) });

export const TOPICS: readonly HelpTopic[] = [
  T(
    'inicio',
    'Bem-vindo',
    `<p>Este programa desenha e simula circuitos de pneumática, hidráulica, elétrica, eletrônica, lógica digital e GRAFCET, para o ensino técnico. Tudo é feito na mesma página: os símbolos vêm da biblioteca, as linhas ligam os conectores e a simulação mostra pressões, vazões, correntes, estados e movimentos.</p>
<h3>Primeiros passos</h3>
<ul><li>Arraste um símbolo da <b>Biblioteca</b> para a página.</li><li>Ligue conectores arrastando de um conector livre até outro (o cursor vira uma mira).</li><li>Dê dois cliques num componente para as propriedades.</li><li>Inicie a simulação com <b>F9</b>; pause com <b>F8</b>; pare com <b>F5</b>.</li></ul>
<p>Use o índice à esquerda ou a busca. Em qualquer diálogo, <b>F1</b> abre o tópico dele.</p>`,
  ),
  T('janela', 'A janela do programa', `<p>No alto fica a <b>barra de acesso rápido</b> (salvar, desfazer, refazer, verificar, o perfil) e a <b>faixa de opções</b> com as páginas de comandos. À esquerda, a <b>Biblioteca</b>; à direita, o <b>Projeto</b>. Embaixo, a barra de estado com mensagens, a página atual e o zoom.</p><p>As janelas laterais se desencaixam pela aba, flutuam, voltam a qualquer lado e podem se recolher sozinhas: o alfinete na aba fixa ou solta a janela.</p>`, 'inicio'),
  T('biblioteca', 'Biblioteca de componentes', `<p>Cada biblioteca aberta é uma aba. A padrão tem todos os componentes das tecnologias ativas e não se modifica (cadeado); as do usuário aceitam copiar, colar, pastas e renomear.</p><ul><li>Busca: termos separados por espaço ou vírgula, em qualquer ordem; a <b>busca aproximada</b> tolera erros de digitação.</li><li>Arraste o símbolo para a página ou dê dois cliques para inserir no centro da vista.</li><li><b>Localizar símbolo</b> (F3) mostra a árvore e a lista alfabética.</li></ul>`, 'inicio'),
  T('projeto', 'Projetos e páginas', `<p>Todo circuito vive num projeto: páginas e pastas numa árvore. Cada nó herda do pai o quadro de desenho, as camadas, as propriedades de simulação e o formato das referências, e pode sobrescrever o que herdou.</p><ul><li>Arraste os nós para reordenar; Ctrl e as setas movem o nó escolhido.</li><li><b>Renumerar páginas</b>: prefixo, número inicial, sufixo e dígitos.</li></ul>`, 'inicio'),
  T('edicao', 'Desenhar e editar', `<p>Selecione com clique ou retângulo; Shift soma à seleção. Arraste para mover; com Shift, copia. <b>R</b> liga a rotação livre e <b>S</b> a escala (só na área de desenho).</p><ul><li>Linhas: arraste de um conector livre; os segmentos se deslocam pelo meio.</li><li>Ctrl+Z desfaz, Ctrl+Y refaz; o desfazer pode ser comum ao projeto (Opções &gt; Geral).</li><li>Shift+A liga a conexão automática ao soltar símbolos.</li><li>Camadas (Ctrl+L), encaixes, cotas e hachuras ficam nas páginas Editar e Inserir.</li></ul>`, 'inicio'),
  T('simulacao', 'Simulação', `<p><b>F9</b> inicia, <b>F8</b> pausa, <b>F5</b> para. Durante a simulação, os comandos de edição ficam desligados; vista, zoom, exibição e instrumentos continuam.</p><ul><li>Clique nos acionamentos manuais (botões, alavancas) para operá-los; o clique direito num seletor mostra as posições.</li><li>Os valores das grandezas aparecem junto aos conectores (Exibir &gt; Valores de grandezas).</li><li>As cores das linhas mostram pressão, corrente e sinal (Opções &gt; Cores das linhas).</li><li>Retroceder, passo único e simular até mudança de estado ficam na página Simulação.</li></ul>`, 'inicio'),
  T('instrumentos', 'Instrumentos e diagramas', `<p>Os instrumentos virtuais (universal, voltímetro, amperímetro, manômetro, medidor de vazão) entram na página e medem durante a simulação. O <b>diagrama de estados</b> registra as grandezas ao longo do tempo e exporta CSV; o osciloscópio mostra sinais com base de tempo e gatilho.</p>`, 'simulacao'),
  T('falhas', 'Falhas e reparo', `<p>Cada componente pode receber uma configuração de falha (Simulação &gt; Falhas). No <b>modo de reparo</b>, o aluno procura o defeito clicando nos componentes; cada tentativa fica registrada com o tempo.</p>`, 'simulacao'),
  T('grafcet', 'GRAFCET', `<p>Etapas, transições, ações e macroetapas são símbolos da biblioteca. As condições e ações usam as variáveis do circuito; a página Exibir escolhe se o texto mostra a designação ou a fórmula.</p>`, 'inicio'),
  T('cad', 'CAD elétrico', `<p>Recursos de documentação de painéis elétricos, na página Inserir e no Projeto:</p><ul><li><b>Interrupções e potenciais</b>: pares de mesmo tipo e identificação viram um só nó.</li><li><b>Referências cruzadas</b>: mostram a página e a coluna do alvo; dois cliques saltam para ele.</li><li><b>Bornes, réguas e cabos</b>: o borne corta a linha; o cabo cruza linhas e distribui os fios.</li><li><b>Imagens de contatos</b> (Shift+I) e <b>numeração de caminhos de corrente</b> (N).</li><li><b>Tabelas</b>, <b>relatórios</b> (listas de peças, bornes, cabos, fiação, exportáveis em CSV), <b>diagrama funcional</b> e <b>importar DXF</b>.</li></ul>`, 'inicio'),
  T('relatorios', 'Relatórios', `<p>Escolha um modelo, as páginas e a classe dos objetos. Os critérios numerados aceitam a lógica Todos, Algum ou uma expressão com E, OU, NÃO e parênteses (por exemplo <code>1 E (2 OU 3)</code>). As colunas usam propriedades separadas por espaço e texto fixo entre aspas. O relatório se refaz sozinho quando o projeto muda.</p>`, 'cad'),
  T('tabelas', 'Tabelas', `<p>Digite numa célula para substituir; F2 edita; Enter e Tab confirmam e andam; Shift+clique escolhe uma faixa para mesclar, alinhar ou colorir. Células que começam com <code>%</code>, <code>Page.</code> ou <code>Project.</code> mostram o valor do atributo; <code>~chave</code> mostra a tradução.</p>`, 'cad'),
  T('diagrama-funcional', 'Diagrama funcional', `<p>Cada linha é um componente com seus estados; as colunas de texto identificam a linha. Clique num cruzamento da grade para criar um vértice; arraste para mover; Del apaga o escolhido. Dois vértices no mesmo passo fazem um salto; <b>Trocar</b> inverte a ordem deles.</p>`, 'cad'),
  T('dxf', 'Importar DXF', `<p>Lê desenhos em DXF de texto: linhas, polilinhas, círculos, arcos, elipses, curvas, textos e blocos. Escolha o papel de destino, o espaço do modelo ou do papel, se entram os objetos ocultos e a escala (ou ajustar ao papel). O desenho entra como um grupo de elementos gráficos.</p>`, 'cad'),
  T('opcoes', 'Opções', `<p>Gerenciar &gt; Opções reúne as preferências do usuário por página: pastas, aparência, textos, cotas, gravação, ligações, avisos, simulação, ambiente, fluido, cores, GRAFCET, som e camadas. <b>Redefinir</b> volta a página aos valores de fábrica; Restaurar configurações padrão volta tudo, inclusive os perfis.</p>`, 'inicio'),
  T('perfis', 'Perfis e personalização', `<p>Um <b>perfil</b> guarda a faixa de opções e os atalhos, a biblioteca visível, os parâmetros e abas dos diálogos, as opções e os circuitos de exercício visíveis. Troque de perfil pela barra de acesso rápido ou em Gerenciar &gt; Perfis.</p><ul><li><b>Modo de configuração</b>: na biblioteca, cada pasta e componente ganha a marca verde (visível) ou a cruz vermelha (oculto); os diálogos ganham o botão <b>Personalizar</b>; as opções ganham caixas por página.</li><li><b>Mostrar todas as configurações</b> exibe o oculto até desligar, se o perfil permitir.</li><li>Senha opcional para sair do perfil ou editá-lo; o perfil pode impedir a troca.</li><li>Perfis na subpasta <code>autostart</code> da pasta de perfis entram ao iniciar.</li><li><b>Personalizar faixa de opções</b>: páginas, grupos, comandos, ícones pequenos ou grandes, barra de acesso rápido e atalhos; importar e exportar.</li></ul>`, 'inicio'),
  T('modelos', 'Modelos', `<p>Gerenciar &gt; Gerenciar modelos lista os modelos por tipo (projetos, páginas, quadros, relatórios, tabelas e exercícios) numa árvore de pastas: as pessoais e as que você aponta no disco ou na rede. Crie, renomeie, mova e remova pastas; use um modelo para criar o documento novo.</p>`, 'inicio'),
  T('didatico', 'Material didático', `<p><b>Descrição do componente</b> (Ajuda, ou o menu do símbolo na biblioteca) mostra o símbolo, o que a família de componentes faz, os conectores e os parâmetros com padrão e faixa.</p><p><b>Circuitos de exercício</b> abre os exemplos do programa e os do professor, por pacote, com miniatura e enunciado. Os do professor são modelos do tipo Exercícios: guarde a página atual no gerenciador de modelos ou aponte uma pasta do disco. No modo de configuração, as caixas escolhem o que o perfil mostra.</p><p><b>Apresentação</b> monta uma sequência de páginas, descrições, tópicos da ajuda, ilustrações e filmes, grava num arquivo e mostra item por item com a barra de início, anterior e próximo, sem bloquear o programa. Listas em texto de apresentações antigas são lidas: os itens são localizados na hora de mostrar.</p>`, 'inicio'),
  T('modulo-es', 'Módulo de E/S e dispositivos', `<p>Os componentes de porta de entrada e saída trocam sinais com uma placa ligada à porta serial pelo protocolo aberto SFIO 1 (8 bits digitais por byte, entradas e saídas analógicas de ±10 V). Escolha a porta uma vez em Simulação &gt; Módulo de E/S; nas próximas simulações a ligação é automática. Sem módulo, a simulação segue com um aviso; se o cabo sair, ela continua e o programa tenta religar.</p><p><b>Mouse 3D</b> (Vista): escolha o aparelho uma vez; deslocar move a vista e puxar ou empurrar muda o zoom.</p><p><b>Tecnologias ativas</b> (Gerenciar): escolha as tecnologias da sessão; a biblioteca mostra só as delas. O diálogo cria um atalho com a escolha. Com <code>--somente-desenho</code> o programa abre só para desenhar.</p>`, 'inicio'),
  T('opc-ua', 'OPC UA', `<p><b>Servidor</b> (Simulação &gt; Servidor OPC UA, ou Opções &gt; OPC UA): com ele ligado, cada simulação publica em <code>opc.tcp://localhost:4840</code> (a porta muda nas opções) as variáveis dos componentes com identificação dada pelo usuário: pasta do projeto, pasta de cada componente e as variáveis, com tipo, unidade e faixa. Os valores estão nas unidades do modelo (SI; pressões absolutas). Só os parâmetros ajustáveis na simulação aceitam escrita. As opções escolhem identificadores textuais ou numéricos e podem gravar a lista de nós.</p><p><b>Cliente</b> (Simulação &gt; Variáveis OPC): ligue uma variável de um componente a um nó de outro servidor, para ler ou escrever, com fator e deslocamento (destino = fator · origem + deslocamento). Procurar lista os servidores anunciados e mostra a árvore de nós. As ligações ficam no componente e funcionam a cada simulação. Booleanos valem 1 e 0; um número vira verdadeiro com |x| ≥ 1; inteiros são arredondados.</p><p><b>Certificados</b>: o programa cria os seus na pasta de dados do aplicativo (opcua/pki). Um cliente com segurança recusado fica em pki/servidor/rejected; para confiar nele, mova o certificado para pki/servidor/trusted/certs.</p><p>O OPC UA funciona só no aplicativo de desktop.</p>`, 'inicio'),
  T('arquivos', 'Arquivos', `<p>Página de circuito, projeto, modelo de projeto, biblioteca, quadro de desenho, símbolo avulso e perfil têm extensões próprias. As páginas gravam compactadas (ou XML legível, se a opção estiver desligada). Arquivos de outro programa trazidos pelo usuário podem ser lidos para migração.</p>`, 'inicio'),
  T('atalhos', 'Atalhos de teclado', '', 'inicio'),
  T('componentes', 'Componentes', `<p>Um tópico por componente da biblioteca padrão, com os conectores e os parâmetros (padrão e faixa). Escolha um componente na página e aperte F1 para abrir o tópico dele.</p>`, 'inicio'),
  T('versoes', 'Histórico de versões', `<h3>0.1</h3><ul><li>Etapa 1: núcleo de simulação, formatos de arquivo e catálogo de componentes.</li><li>Etapa 2: editor de páginas, biblioteca, projeto e simulação interativa.</li><li>Etapa 3: instrumentos, diagramas, falhas, GRAFCET e impressão.</li><li>Etapa 4: componentes do catálogo completo, desenho avançado, CAD elétrico, perfis, personalização e ajuda.</li></ul>`, 'inicio'),
];

/** Tópico do diálogo aberto (F1 contextual). */
export const DIALOG_TOPICS: Readonly<Record<string, string>> = {
  component: 'edicao',
  line: 'edicao',
  text: 'edicao',
  graphic: 'edicao',
  layers: 'edicao',
  'selection-filter': 'edicao',
  instrument: 'instrumentos',
  diagram: 'instrumentos',
  'diagram-traces': 'instrumentos',
  failures: 'falhas',
  page: 'projeto',
  node: 'projeto',
  renumber: 'projeto',
  options: 'opcoes',
  profiles: 'perfis',
  profile: 'perfis',
  ribbon: 'perfis',
  'find-symbol': 'biblioteca',
  report: 'relatorios',
  table: 'tabelas',
  'function-diagram': 'diagrama-funcional',
  dxf: 'dxf',
  'cross-ref': 'cad',
  references: 'cad',
  strips: 'cad',
  cables: 'cad',
  'insert-terminals': 'cad',
  'insert-interruption': 'cad',
  conduction: 'cad',
  translations: 'cad',
  'mechanical-link': 'cad',
  'contact-image': 'cad',
  templates: 'modelos',
  exercises: 'didatico',
  presentation: 'didatico',
  technologies: 'modulo-es',
  'opc-links': 'opc-ua',
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Tópico gerado de uma classe: conectores e parâmetros do catálogo. */
export function componentTopic(c: ClassInfo): HelpTopic {
  const params = c.parameters.filter((p) => !p.editOnly);
  const rows = params
    .map((p) => `<tr><td>${esc(p.label)}</td><td>${esc(p.default)}${p.unit ? ` ${esc(p.unit)}` : ''}</td><td>${p.min !== undefined || p.max !== undefined ? `${esc(p.min ?? '…')} a ${esc(p.max ?? '…')}` : ''}</td></tr>`)
    .join('');
  const conns = c.connectors.map((k) => esc(k.label || k.ident)).join(', ');
  return {
    id: `classe:${c.id}`,
    title: c.title,
    parent: 'componentes',
    html: `${familyDescription(c.id) ? `<p>${esc(familyDescription(c.id))}</p>` : ''}<p><code>${esc(c.id)}</code></p>${conns ? `<p><b>Conectores:</b> ${conns}</p>` : ''}${rows ? `<table><thead><tr><th>Parâmetro</th><th>Padrão</th><th>Faixa</th></tr></thead><tbody>${rows}</tbody></table>` : '<p>Sem parâmetros ajustáveis.</p>'}${c.failureModes.length ? `<p><b>Falhas possíveis:</b> ${c.failureModes.length}.</p>` : ''}`,
  };
}

export function topicById(id: string): HelpTopic | undefined {
  if (id.startsWith('classe:')) {
    const c = getClass(id.slice(7));
    return c ? componentTopic(c) : undefined;
  }
  return TOPICS.find((t) => t.id === id);
}

/** Classes da biblioteca padrão, uma vez cada, em ordem alfabética. */
export function componentIndex(): { id: string; title: string }[] {
  const seen = new Set<string>();
  const out: { id: string; title: string }[] = [];
  for (const e of allEntries()) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    out.push({ id: `classe:${e.id}`, title: e.title });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title, 'pt'));
}

export { esc as escapeHtml };
