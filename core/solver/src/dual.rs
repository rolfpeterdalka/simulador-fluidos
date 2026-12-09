//! Número dual de uma direção: `v + d·ε`, com ε² = 0. Avaliar o resíduo com a
//! variável j semeada (d = 1 em z_j e d = c em ż_j) dá a coluna j da matriz
//! de iteração `∂F/∂z + c·∂F/∂ż` de uma vez.

use crate::scalar::Scalar;
use core::ops::{Add, AddAssign, Div, DivAssign, Mul, MulAssign, Neg, Sub, SubAssign};

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Dual {
    pub v: f64,
    pub d: f64,
}

impl Dual {
    #[inline]
    pub const fn new(v: f64, d: f64) -> Self {
        Self { v, d }
    }
    #[inline]
    pub const fn constant(v: f64) -> Self {
        Self { v, d: 0.0 }
    }
    #[inline]
    fn chain(self, v: f64, dv: f64) -> Self {
        Self { v, d: if self.d == 0.0 { 0.0 } else { self.d * dv } }
    }
}

impl Add for Dual {
    type Output = Self;
    #[inline]
    fn add(self, o: Self) -> Self {
        Self::new(self.v + o.v, self.d + o.d)
    }
}
impl Sub for Dual {
    type Output = Self;
    #[inline]
    fn sub(self, o: Self) -> Self {
        Self::new(self.v - o.v, self.d - o.d)
    }
}
impl Mul for Dual {
    type Output = Self;
    #[inline]
    fn mul(self, o: Self) -> Self {
        Self::new(self.v * o.v, self.d * o.v + self.v * o.d)
    }
}
impl Div for Dual {
    type Output = Self;
    #[inline]
    fn div(self, o: Self) -> Self {
        Self::new(self.v / o.v, (self.d * o.v - self.v * o.d) / (o.v * o.v))
    }
}
impl Neg for Dual {
    type Output = Self;
    #[inline]
    fn neg(self) -> Self {
        Self::new(-self.v, -self.d)
    }
}
impl Add<f64> for Dual {
    type Output = Self;
    #[inline]
    fn add(self, o: f64) -> Self {
        Self::new(self.v + o, self.d)
    }
}
impl Sub<f64> for Dual {
    type Output = Self;
    #[inline]
    fn sub(self, o: f64) -> Self {
        Self::new(self.v - o, self.d)
    }
}
impl Mul<f64> for Dual {
    type Output = Self;
    #[inline]
    fn mul(self, o: f64) -> Self {
        Self::new(self.v * o, self.d * o)
    }
}
impl Div<f64> for Dual {
    type Output = Self;
    #[inline]
    fn div(self, o: f64) -> Self {
        Self::new(self.v / o, self.d / o)
    }
}
impl Add<Dual> for f64 {
    type Output = Dual;
    #[inline]
    fn add(self, o: Dual) -> Dual {
        o + self
    }
}
impl Sub<Dual> for f64 {
    type Output = Dual;
    #[inline]
    fn sub(self, o: Dual) -> Dual {
        Dual::new(self - o.v, -o.d)
    }
}
impl Mul<Dual> for f64 {
    type Output = Dual;
    #[inline]
    fn mul(self, o: Dual) -> Dual {
        o * self
    }
}
impl Div<Dual> for f64 {
    type Output = Dual;
    #[inline]
    fn div(self, o: Dual) -> Dual {
        Dual::constant(self) / o
    }
}

macro_rules! assign_ops {
    ($($tr:ident $f:ident $op:tt),*) => {$(
        impl $tr for Dual {
            #[inline]
            fn $f(&mut self, o: Self) { *self = *self $op o; }
        }
    )*};
}
assign_ops!(AddAssign add_assign +, SubAssign sub_assign -, MulAssign mul_assign *, DivAssign div_assign /);

impl Scalar for Dual {
    #[inline]
    fn cst(v: f64) -> Self {
        Self::constant(v)
    }
    #[inline]
    fn value(self) -> f64 {
        self.v
    }
    #[inline]
    fn sqrt(self) -> Self {
        let s = self.v.sqrt();
        self.chain(s, 0.5 / s)
    }
    #[inline]
    fn exp(self) -> Self {
        let e = self.v.exp();
        self.chain(e, e)
    }
    #[inline]
    fn ln(self) -> Self {
        self.chain(self.v.ln(), 1.0 / self.v)
    }
    #[inline]
    fn abs(self) -> Self {
        if self.v < 0.0 { -self } else { self }
    }
    #[inline]
    fn tanh(self) -> Self {
        let t = self.v.tanh();
        self.chain(t, 1.0 - t * t)
    }
    #[inline]
    fn sin(self) -> Self {
        self.chain(self.v.sin(), self.v.cos())
    }
    #[inline]
    fn cos(self) -> Self {
        self.chain(self.v.cos(), -self.v.sin())
    }
    #[inline]
    fn atan(self) -> Self {
        self.chain(self.v.atan(), 1.0 / (1.0 + self.v * self.v))
    }
    #[inline]
    fn powf(self, n: f64) -> Self {
        if n == 0.0 {
            return Self::constant(1.0);
        }
        self.chain(self.v.powf(n), n * self.v.powf(n - 1.0))
    }
    #[inline]
    fn powi(self, n: i32) -> Self {
        if n == 0 {
            return Self::constant(1.0);
        }
        self.chain(self.v.powi(n), n as f64 * self.v.powi(n - 1))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn deriv(f: impl Fn(Dual) -> Dual, x: f64) -> f64 {
        f(Dual::new(x, 1.0)).d
    }

    #[test]
    fn derivadas_conferem_com_diferencas_finitas() {
        let fs: Vec<(Box<dyn Fn(Dual) -> Dual>, Box<dyn Fn(f64) -> f64>)> = vec![
            (Box::new(|x| x * x * 3.0 - x / 2.0), Box::new(|x| x * x * 3.0 - x / 2.0)),
            (Box::new(|x| (x.sqrt() + 1.0) / x), Box::new(|x| (x.sqrt() + 1.0) / x)),
            (Box::new(|x| x.exp().ln() * x.tanh()), Box::new(|x| x.exp().ln() * x.tanh())),
            (Box::new(|x| x.sin() * x.cos() + x.atan()), Box::new(|x| x.sin() * x.cos() + x.atan())),
            (Box::new(|x| x.powf(2.5) - x.powi(3) + 1.0 / x), Box::new(|x| x.powf(2.5) - x.powi(3) + 1.0 / x)),
        ];
        for (fd, ff) in &fs {
            for &x in &[0.3, 1.0, 2.7] {
                let h = 1e-6;
                let num = (ff(x + h) - ff(x - h)) / (2.0 * h);
                let ad = deriv(fd, x);
                assert!((num - ad).abs() < 1e-6 * (1.0 + ad.abs()), "x={x} num={num} ad={ad}");
            }
        }
    }
}
