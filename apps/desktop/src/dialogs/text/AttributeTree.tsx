/**
 * Árvore de atributos do texto ligado (5.12): marcadores predefinidos,
 * atributos da página e do projeto e, por objeto com identificação dada
 * pelo usuário (sem "?"), os atributos dele. Clicar numa folha acrescenta a
 * referência como uma linha do texto; a de um objeto também liga o texto a ele.
 */
import { makeStyles, Tree, TreeItem, TreeItemLayout, tokens } from '@fluentui/react-components';
import { type CircuitObject, type ComponentObject, type GroupObject, walkObjects } from '@sf/document';
import { MARKERS, OBJECT_ATTRIBUTES, PAGE_REF, PROJECT_REF, type TextScope } from '@sf/editor';

const useStyles = makeStyles({
  box: {
    maxHeight: '200px',
    overflowY: 'auto',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  ref: { color: tokens.colorNeutralForeground3, marginLeft: tokens.spacingHorizontalS, fontFamily: tokens.fontFamilyMonospace, fontSize: tokens.fontSizeBase200 },
});

const documented = (o: CircuitObject): o is ComponentObject | GroupObject => (o.kind === 'component' && !!o.objectRef) || (o.kind === 'group' && !!o.macro);

export interface LinkTarget {
  ident: string;
  /** Identificação (e descrição) mostrada. */
  label: string;
  /** Nomes dos atributos do usuário do objeto. */
  attributes: string[];
}

/** Objetos que um texto pode mostrar (5.12): componentes e macros com identificação do usuário. */
export function linkTargetsOf(objects: readonly CircuitObject[]): LinkTarget[] {
  const out: LinkTarget[] = [];
  for (const o of walkObjects(objects)) {
    if (!documented(o)) continue;
    const name = o.dki?.designation?.value;
    if (!name || name.startsWith('?')) continue;
    const description = o.dki?.description;
    out.push({ ident: o.ident, label: description ? `${name} (${description})` : name, attributes: (o.userData ?? []).map((a) => a.name).filter(Boolean) });
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

interface Props {
  scope: TextScope;
  targets: readonly LinkTarget[];
  onPick: (ref: string, target?: string) => void;
}

export function AttributeTree({ scope, targets, onPick }: Props) {
  const styles = useStyles();
  const leaf = (key: string, label: string, ref: string, target?: string) => (
    <TreeItem key={key} itemType="leaf" value={key} onClick={() => onPick(ref, target)} onKeyDown={(e) => e.key === 'Enter' && onPick(ref, target)}>
      <TreeItemLayout>
        {label}
        <span className={styles.ref}>{ref}</span>
      </TreeItemLayout>
    </TreeItem>
  );
  const branch = (key: string, label: string, children: React.ReactNode[]) => (
    <TreeItem key={key} itemType="branch" value={key}>
      <TreeItemLayout>{label}</TreeItemLayout>
      <Tree>
        {children.length ? (
          children
        ) : (
          <TreeItem itemType="leaf" value={`${key}/none`}>
            <TreeItemLayout>(nenhum)</TreeItemLayout>
          </TreeItem>
        )}
      </Tree>
    </TreeItem>
  );
  return (
    <div className={styles.box}>
      <Tree aria-label="Atributos" size="small" defaultOpenItems={['markers']}>
        {leaf('literal', 'Texto fixo', '"Texto"')}
        {branch(
          'markers',
          'Marcadores',
          MARKERS.map((m) => leaf(`m/${m.name}`, m.label, `%${m.name}`)),
        )}
        {branch(
          'page',
          'Página',
          [...scope.page.keys()].map((name) => leaf(`p/${name}`, name, `${PAGE_REF}${name}`)),
        )}
        {branch(
          'project',
          'Projeto',
          [...scope.project.keys()].map((name) => leaf(`j/${name}`, name, `${PROJECT_REF}${name}`)),
        )}
        {targets.map((t) =>
          branch(`o/${t.ident}`, t.label, [
            ...OBJECT_ATTRIBUTES.map((a) => leaf(`o/${t.ident}/${a.name}`, a.label, a.name, t.ident)),
            ...t.attributes.map((name) => leaf(`o/${t.ident}/u/${name}`, name, name, t.ident)),
          ]),
        )}
      </Tree>
    </div>
  );
}
