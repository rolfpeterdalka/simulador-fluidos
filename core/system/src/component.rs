use crate::domain::Phase;
use crate::eval::{Eval, EventCtx, InitCtx, View};
use crate::spec::Spec;
use sf_solver::{Dual, Scalar};

/// O que um modelo de componente implementa. Só `spec` e `residual` são
/// obrigatórios; o resíduo é escrito uma vez, genérico no escalar, e serve
/// tanto para os valores quanto para as derivadas (números duais).
pub trait Model: 'static {
    fn spec(&self) -> Spec;
    fn residual<S: Scalar>(&self, e: &mut Eval<'_, S>);
    /// Modos e estados iniciais (18.3).
    fn init(&self, _c: &mut InitCtx<'_>) {}
    /// Funções de cruzamento g (uma por `Spec::roots`).
    fn roots(&self, _v: &View<'_>, _g: &mut [f64]) {}
    /// Atualização dos modos na fase dada (18.2).
    fn event(&self, _phase: Phase, _c: &mut EventCtx<'_>) {}
    /// Próximo evento de tempo pendente, lido dos modos.
    fn next_time_event(&self, _v: &View<'_>) -> Option<f64> {
        None
    }
    /// Saídas observáveis (uma por `Spec::outputs`).
    fn outputs(&self, _v: &View<'_>, _out: &mut [f64]) {}
}

/// Versão com despacho dinâmico, usada pelo sistema; implementada para todo `Model`.
pub trait Component {
    fn describe(&self) -> Spec;
    fn eval_f64(&self, e: &mut Eval<'_, f64>);
    fn eval_dual(&self, e: &mut Eval<'_, Dual>);
    fn initialize(&self, c: &mut InitCtx<'_>);
    fn zero_crossings(&self, v: &View<'_>, g: &mut [f64]);
    fn handle_event(&self, phase: Phase, c: &mut EventCtx<'_>);
    fn time_event(&self, v: &View<'_>) -> Option<f64>;
    fn compute_outputs(&self, v: &View<'_>, out: &mut [f64]);
}

impl<M: Model> Component for M {
    fn describe(&self) -> Spec {
        Model::spec(self)
    }
    fn eval_f64(&self, e: &mut Eval<'_, f64>) {
        Model::residual(self, e)
    }
    fn eval_dual(&self, e: &mut Eval<'_, Dual>) {
        Model::residual(self, e)
    }
    fn initialize(&self, c: &mut InitCtx<'_>) {
        Model::init(self, c)
    }
    fn zero_crossings(&self, v: &View<'_>, g: &mut [f64]) {
        Model::roots(self, v, g)
    }
    fn handle_event(&self, phase: Phase, c: &mut EventCtx<'_>) {
        Model::event(self, phase, c)
    }
    fn time_event(&self, v: &View<'_>) -> Option<f64> {
        Model::next_time_event(self, v)
    }
    fn compute_outputs(&self, v: &View<'_>, out: &mut [f64]) {
        Model::outputs(self, v, out)
    }
}
