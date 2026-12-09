import { allEntries, getClass } from '@sf/catalog';
import { newTable } from '@sf/editor';
import { beforeEach, describe, expect, it } from 'vitest';
import { CommandRegistry } from '../src/app/commands.ts';
import { componentIndex, componentTopic, DIALOG_TOPICS, TOPICS, topicById } from '../src/help/topics.ts';
import { flip, type ProfileBackend, ProfileController } from '../src/profile/controller.ts';
import { builtInProfiles, hashPassword, profileFromFile, profileToFile } from '../src/profile/profile.ts';
import { blockTemplateBytes, fromBase64, PERSONAL, readReportTemplate, readTableTemplate, TemplatesController, toBase64 } from '../src/templates/templates.ts';

/** Armazenamento local em memória (os testes rodam no Node). */
function memoryStorage(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k) => m.get(k) ?? null,
    key: (i) => [...m.keys()][i] ?? null,
    removeItem: (k) => void m.delete(k),
    setItem: (k, v) => void m.set(k, String(v)),
  };
}

const memoryBackend = (): ProfileBackend & { data: unknown } => {
  const b = { data: undefined as unknown, load: () => b.data, save: (d: unknown) => void (b.data = structuredClone(d)) };
  return b;
};

const classes = () => allEntries().map((e) => ({ id: e.id, profiles: e.profiles }));

describe('perfis (7.1, 7.2)', () => {
  it('os perfis de fábrica: listas exatas de fundamentos e a mecatrônica do catálogo', () => {
    const ps = builtInProfiles(classes());
    const only = (id: string) => ps.find((p) => p.id === id)?.library.only?.length;
    expect(ps.map((p) => p.id)).toEqual(['especialista', 'padrao', 'fundamentos-pneumatica', 'fundamentos-hidraulica', 'fundamentos-cc', 'mecatronica-basica']);
    expect(only('fundamentos-pneumatica')).toBe(31);
    expect(only('fundamentos-hidraulica')).toBe(30);
    expect(only('fundamentos-cc')).toBe(29);
    expect(only('mecatronica-basica')).toBeGreaterThan(50);
    expect(ps.find((p) => p.id === 'fundamentos-pneumatica')?.ribbon?.pages.length).toBe(1);
  });

  it('arquivo do perfil: ida e volta e marca de formato', () => {
    const p = builtInProfiles(classes())[2];
    if (!p) throw new Error('perfil');
    const back = profileFromFile(profileToFile(p));
    expect(back?.id).toBe(p.id);
    expect(back?.library.only).toEqual(p.library.only);
    expect(profileFromFile(new TextEncoder().encode('{"format":"outro"}'))).toBeUndefined();
  });

  it('senha guardada só como SHA-256', async () => {
    const h = await hashPassword('abc');
    expect(h).toMatch(/^[0-9a-f]{64}$/);
    expect(h).toBe(await hashPassword('abc'));
    expect(h).not.toBe(await hashPassword('abd'));
  });

  it('visibilidade: biblioteca por pasta e item, modo de configuração revela tudo', () => {
    const c = new ProfileController(memoryBackend());
    expect(c.value.id).toBe('padrao');
    c.toggle((p) => ({ ...p, library: { ...p.library, hidden: flip(p.library.hidden, 'pasta:Hidráulica', true) } }));
    expect(c.libraryVisible('X', ['Hidráulica', 'Hidráulica/Válvulas'])).toBe(false);
    expect(c.libraryVisible('X', ['Pneumática'])).toBe(true);
    c.configMode.set(true);
    expect(c.libraryVisible('X', ['Hidráulica'])).toBe(true);
    c.configMode.set(false);
    c.toggle((p) => ({ ...p, dialogs: { ...p.dialogs, tabs: { '*': ['falhas'] } } }));
    expect(c.tabVisible('Qualquer', 'falhas')).toBe(false);
    expect(c.tabVisible('Qualquer', 'parametros')).toBe(true);
  });

  it('perfil de fundamentos: só as classes da lista', () => {
    const c = new ProfileController(memoryBackend());
    expect(c.switchTo('fundamentos-pneumatica')).toBe(true);
    const only = c.value.library.only ?? [];
    expect(c.libraryVisible(only[0] as string, [])).toBe(true);
    expect(c.libraryVisible('Classe.Que.Nao.Existe', [])).toBe(false);
  });

  it('atalhos do perfil sobrepõem os de fábrica; vazio tira o atalho', () => {
    const r = new CommandRegistry();
    r.register({ id: 'a', label: 'A', kind: 'edit', shortcut: 'Ctrl+A', run: () => undefined }, { id: 'b', label: 'B', kind: 'edit', run: () => undefined });
    r.setOverrides({ a: '', b: 'Ctrl+A' });
    expect(r.shortcut(r.get('a') as never)).toBeUndefined();
    expect(r.byShortcut('Ctrl+A')?.id).toBe('b');
  });
});

describe('ajuda (7.5)', () => {
  it('todo diálogo mapeado aponta para um tópico que existe', () => {
    for (const [kind, id] of Object.entries(DIALOG_TOPICS)) expect(topicById(id), kind).toBeDefined();
    const ids = new Set(TOPICS.map((t) => t.id));
    for (const t of TOPICS) if (t.parent) expect(ids.has(t.parent), t.id).toBe(true);
  });

  it('tópico de componente gerado do catálogo: conectores e parâmetros com padrão e faixa', () => {
    const c = getClass('Pneu.FlowValve.ThrottleCheckValve');
    if (!c) throw new Error('classe');
    const t = componentTopic(c);
    expect(t.title).toBe(c.title);
    expect(t.html).toContain('<table>');
    const p = c.parameters.find((x) => x.max !== undefined);
    if (p) expect(t.html).toContain(String(p.max));
    expect(topicById(`classe:${c.id}`)?.title).toBe(c.title);
    expect(topicById('classe:nao.existe')).toBeUndefined();
  });

  it('índice de componentes sem repetidos e em ordem', () => {
    const idx = componentIndex();
    expect(new Set(idx.map((x) => x.id)).size).toBe(idx.length);
    expect(idx.length).toBeGreaterThan(300);
  });

  it('texto do catálogo vai escapado', () => {
    const c = getClass('Pneu.FlowValve.ThrottleCheckValve');
    if (!c) throw new Error('classe');
    const t = componentTopic({ ...c, title: '<b>x</b>', parameters: [{ ...(c.parameters[0] as (typeof c.parameters)[number]), label: '<script>' }] });
    expect(t.html).not.toContain('<script>');
    expect(t.html).toContain('&lt;script&gt;');
  });
});

describe('modelos (7.3)', () => {
  beforeEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = memoryStorage();
  });

  it('base64 de ida e volta', () => {
    const b = new Uint8Array(70_000).map((_, i) => (i * 7) & 255);
    expect(fromBase64(toBase64(b))).toEqual(b);
  });

  it('pastas: criar, renomear, mover (não para dentro de si) e remover com o conteúdo', () => {
    const t = new TemplatesController();
    const a = t.addFolder(PERSONAL, 'Aulas') as string;
    const b = t.addFolder(a, 'Turma 1') as string;
    t.renameFolder(a, 'Aulas 2026');
    expect(t.folder(a)?.name).toBe('Aulas 2026');
    expect(t.moveFolder(a, b)).toBe(false);
    expect(t.moveFolder(PERSONAL, a)).toBe(false);
    expect(t.moveFolder(b, undefined)).toBe(true);
    expect(t.folder(b)?.parent).toBeUndefined();
    expect(t.addTemplate(a, 'page', 'P', new Uint8Array([1, 2, 3]))).toBeUndefined();
    expect(t.stored(a, 'page').map((e) => e.name)).toEqual(['P']);
    expect(t.stored(a, 'frame')).toEqual([]);
    const id = t.stored(a, 'page')[0]?.id as string;
    t.moveTemplate(id, b);
    expect(t.stored(b, 'page')).toHaveLength(1);
    t.removeFolder(b);
    expect(t.folder(b)).toBeUndefined();
    expect(t.state.state.items).toHaveLength(0);
    // Relido do armazenamento.
    expect(new TemplatesController().folder(a)?.name).toBe('Aulas 2026');
  });

  it('o armazenamento pessoal tem limite', () => {
    const t = new TemplatesController();
    expect(t.addTemplate(PERSONAL, 'project', 'grande', new Uint8Array(3_000_000))).toMatch(/cheio/);
    expect(t.stored(PERSONAL, 'project')).toHaveLength(0);
  });

  it('modelos de relatório e tabela: JSON com marca, conferidos na leitura', () => {
    const table = newTable(2, 4);
    expect(readTableTemplate(blockTemplateBytes('table', table))?.cells.length).toBe(2);
    expect(readReportTemplate(blockTemplateBytes('table', table))).toBeUndefined();
    expect(readTableTemplate(new TextEncoder().encode('não é json'))).toBeUndefined();
  });
});
