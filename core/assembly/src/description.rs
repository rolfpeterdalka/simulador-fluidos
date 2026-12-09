use serde::{Deserialize, Serialize};
use sf_models::constants::{BULK_MODULUS_TESTS, P_ATM, T_AMBIENT};
use std::collections::BTreeMap;

/// Circuito pronto para simular, produzido pela interface a partir do
/// documento: páginas reunidas, rótulos resolvidos e parâmetros em SI (8.2).
#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CircuitDesc {
    pub components: Vec<ComponentDesc>,
    /// Pares de pontas ligadas: "componente.conector", ou um nome livre
    /// (derivação, potencial) que junta todas as pontas com o mesmo nome.
    #[serde(default)]
    pub connections: Vec<[String; 2]>,
    #[serde(default)]
    pub observe: Vec<ObserveDesc>,
    /// Saídas da sonda rápida dos osciloscópios (9.4), gravadas só enquanto ela estiver ligada.
    #[serde(default)]
    pub probe: Vec<ObserveDesc>,
    #[serde(default)]
    pub options: SimOptionsDesc,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ComponentDesc {
    /// Identificação única no circuito (o `ident` do objeto).
    pub id: String,
    /// Classe do catálogo.
    pub class: String,
    /// Parâmetros pelo ident do Anexo A, em SI.
    #[serde(default)]
    pub params: BTreeMap<String, f64>,
    /// Escolhas que mudam a estrutura do modelo (por exemplo o domínio).
    #[serde(default)]
    pub options: BTreeMap<String, String>,
    /// Configuração dos editores configuráveis (5.7): caixas e acionamentos de
    /// válvulas, marcas de régua, perfis. O formato é o de cada classe.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub config: Option<serde_json::Value>,
}

#[derive(Clone, Debug, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ObserveDesc {
    pub component: String,
    pub output: String,
}

/// Opções de simulação e ambiente da página (19.2), em SI.
#[derive(Clone, Debug, Deserialize, Serialize)]
#[serde(rename_all = "camelCase", default)]
pub struct SimOptionsDesc {
    /// Intervalo de saída em s (0,1 ms a 100 ms).
    pub output_interval: f64,
    pub auto_step: bool,
    /// Modo de verificação dos testes: tolerância relativa 1e-8 (18.4).
    pub verification: bool,
    pub single_step: f64,
    pub atmospheric_pressure: f64,
    pub ambient_temperature: f64,
    pub bulk_modulus: f64,
    /// Semente dos sorteios da partida (17.1); ausente, cada partida sorteia outros valores.
    pub seed: Option<u64>,
}

impl Default for SimOptionsDesc {
    fn default() -> Self {
        Self {
            output_interval: 1e-3,
            auto_step: true,
            verification: false,
            single_step: 0.05,
            atmospheric_pressure: P_ATM,
            ambient_temperature: T_AMBIENT,
            bulk_modulus: BULK_MODULUS_TESTS,
            seed: None,
        }
    }
}
