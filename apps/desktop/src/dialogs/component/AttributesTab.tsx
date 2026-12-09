/**
 * Tabela de atributos do usuário (5.12): pares nome e valor. A última linha
 * vazia acrescenta; Del num campo vazio, ou o botão da linha, apaga a linha.
 * Com `inherited` (atributos da página), os herdados do projeto aparecem
 * acinzentados com "Herdar do projeto" marcado; desmarcar copia o valor para
 * a página, que passa a sobrescrevê-lo.
 */
import {
  Button,
  Checkbox,
  Input,
  makeStyles,
  tokens,
} from "@fluentui/react-components";
import { DeleteRegular } from "@fluentui/react-icons";
import type { Attribute } from "@sf/editor";
import { useFormStyles } from "./fields.tsx";

const useStyles = makeStyles({
  grid: {
    display: "grid",
    gridTemplateColumns: "1fr 1.4fr 32px",
    gap: tokens.spacingHorizontalS,
    alignItems: "center",
  },
  withInherit: { gridTemplateColumns: "1fr 1.4fr auto 32px" },
  head: { fontWeight: tokens.fontWeightSemibold },
});

interface Props {
  list: readonly Attribute[];
  onChange: (list: Attribute[]) => void;
  /** Atributos herdados (do projeto e das pastas), para a tabela da página. */
  inherited?: readonly Attribute[];
}

/** Linha da tabela: um atributo próprio (índice em `list`) ou um herdado sem sobrescrever. */
type Row =
  { own: number; inherits?: Attribute } | { own: -1; inherits: Attribute };

export function AttributesTab({ list, onChange, inherited }: Props) {
  const styles = useStyles();
  const form = useFormStyles();
  const withInherit = inherited !== undefined;
  const rows: Row[] = [];
  for (const h of inherited ?? []) {
    const own = list.findIndex((a) => a.name === h.name);
    rows.push(own >= 0 ? { own, inherits: h } : { own: -1, inherits: h });
  }
  list.forEach((a, i) => {
    if (!rows.some((r) => r.own === i)) rows.push({ own: i });
  });
  const blank = { name: "", value: "" };
  const set = (i: number, a: Attribute) =>
    onChange(
      i < list.length ? list.map((r, j) => (j === i ? a : r)) : [...list, a],
    );
  const remove = (i: number) => onChange(list.filter((_, j) => j !== i));

  const field = (
    label: string,
    value: string,
    opts: {
      placeholder?: string;
      disabled?: boolean;
      onChange?: (v: string) => void;
      onDelete?: () => void;
    },
  ) => (
    <Input
      aria-label={label}
      value={value}
      placeholder={opts.placeholder ?? ""}
      disabled={!!opts.disabled}
      onChange={(_, d) => opts.onChange?.(d.value)}
      onKeyDown={(e) => {
        if (
          e.key === "Delete" &&
          opts.onDelete &&
          e.currentTarget.value === ""
        ) {
          e.preventDefault();
          opts.onDelete();
        }
      }}
    />
  );

  return (
    <div className={form.form}>
      <div
        className={
          withInherit ? `${styles.grid} ${styles.withInherit}` : styles.grid
        }
      >
        <span className={styles.head}>Nome</span>
        <span className={styles.head}>Valor</span>
        {withInherit && <span className={styles.head}>Herdar do projeto</span>}
        <span />
        {[
          ...rows.map((r, n) => {
            if (r.own < 0) {
              const h = r.inherits as Attribute;
              return (
                <div key={`h${n}`} style={{ display: "contents" }}>
                  {field(`Nome do atributo herdado ${h.name}`, h.name, {
                    disabled: true,
                  })}
                  {field(`Valor do atributo herdado ${h.name}`, h.value, {
                    disabled: true,
                  })}
                  <Checkbox
                    aria-label={`Herdar ${h.name} do projeto`}
                    checked
                    onChange={() =>
                      onChange([...list, { name: h.name, value: h.value }])
                    }
                  />
                  <span />
                </div>
              );
            }
            const i = r.own;
            const a = list[i] as Attribute;
            return (
              <div key={`o${n}`} style={{ display: "contents" }}>
                {field(`Nome do atributo ${n + 1}`, a.name, {
                  disabled: !!r.inherits,
                  onChange: (v) => set(i, { ...a, name: v }),
                  onDelete: () => remove(i),
                })}
                {field(`Valor do atributo ${n + 1}`, a.value, {
                  onChange: (v) => set(i, { ...a, value: v }),
                  onDelete: () => remove(i),
                })}
                {withInherit &&
                  (r.inherits ? (
                    <Checkbox
                      aria-label={`Herdar ${a.name} do projeto`}
                      checked={false}
                      onChange={() => remove(i)}
                    />
                  ) : (
                    <span />
                  ))}
                {r.inherits ? (
                  <span />
                ) : (
                  <Button
                    aria-label="Apagar atributo"
                    appearance="subtle"
                    icon={<DeleteRegular />}
                    onClick={() => remove(i)}
                  />
                )}
              </div>
            );
          }),
          // A mesma chave que a linha terá ao receber o primeiro caractere: o foco fica no campo.
          <div key={`o${rows.length}`} style={{ display: "contents" }}>
            {field("Nome do novo atributo", "", {
              placeholder: "Novo atributo",
              onChange: (v) => set(list.length, { ...blank, name: v }),
            })}
            {field("Valor do novo atributo", "", {
              onChange: (v) => set(list.length, { ...blank, value: v }),
            })}
            {withInherit && <span />}
            <span />
          </div>,
        ]}
      </div>
      {list.some((a) => !a.name.trim()) && (
        <span className={form.note}>Atributos sem nome não são gravados.</span>
      )}
    </div>
  );
}
