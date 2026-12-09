/**
 * Página OPC UA das opções (4.8, 13.1): porta do servidor, forma dos
 * identificadores de nó, lista de nós e servidor ligado. O servidor só
 * existe no aplicativo de desktop.
 */
import { Checkbox, Field, Input } from '@fluentui/react-components';
import { useState } from 'react';
import type { OpcSettings } from '../../settings/settings.ts';
import { useFormStyles } from '../component/fields.tsx';

export function OpcPage({ value, desktop, onChange }: { value: OpcSettings; desktop: boolean; onChange: (v: Partial<OpcSettings>) => void }) {
  const form = useFormStyles();
  const [port, setPort] = useState(String(value.port));
  const n = Number(port);
  const bad = !Number.isInteger(n) || n < 1 || n > 65535;
  return (
    <div className={form.form}>
      {!desktop && <span className={form.note}>O servidor e o cliente OPC UA funcionam só no aplicativo de desktop.</span>}
      <Checkbox label="Habilitar o servidor OPC UA" checked={value.server} onChange={(_, d) => onChange({ server: d.checked === true })} />
      <Field label="Porta do servidor" hint={`Endereço: opc.tcp://localhost:${bad ? '…' : n}`} {...(bad ? { validationMessage: 'Porta de 1 a 65535.' } : {})}>
        <Input
          value={port}
          style={{ width: 120 }}
          onChange={(_, d) => {
            setPort(d.value);
            const p = Number(d.value);
            if (Number.isInteger(p) && p >= 1 && p <= 65535) onChange({ port: p });
          }}
        />
      </Field>
      <Checkbox label="Identificadores de nó numéricos (em vez de textuais)" checked={value.numericIds} onChange={(_, d) => onChange({ numericIds: d.checked === true })} />
      <Checkbox label="Identificadores detalhados, começando pela descrição do projeto" checked={value.detailedIds} disabled={value.numericIds} onChange={(_, d) => onChange({ detailedIds: d.checked === true })} />
      <Checkbox label="Gravar a lista de nós a cada simulação" checked={value.writeNodeList} onChange={(_, d) => onChange({ writeNodeList: d.checked === true })} />
      <span className={form.note}>
        Os certificados do programa ficam na pasta de dados do aplicativo, em opcua/pki. Um cliente com segurança que for recusado tem o certificado guardado em pki/servidor/rejected; para confiar nele, mova o arquivo para pki/servidor/trusted/certs.
      </span>
    </div>
  );
}
