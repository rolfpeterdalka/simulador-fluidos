//! Mecânica: régua de distância (3.1, 10.1), componentes rotacionais e
//! junta rígida linear (17.3, D136).

use crate::registry::{Instance, Registry};
use sf_models::mech::{DistanceRule, RigidJoint, RotationalComponent, RotationalComponent2};

pub fn register(r: &mut Registry) {
    r.register("Mech.FS3.DistanceRule", |_, _| Ok(Instance::new(DistanceRule)));
    r.register("Mech.RotationalComponent", |_, _| Ok(Instance::new(RotationalComponent)));
    r.register("Mech.RotationalComponent2Flanges", |_, _| Ok(Instance::new(RotationalComponent2)));
    r.register("Mech.Translational.Components.RigidJoint1D", |_, _| Ok(Instance::new(RigidJoint)));
}
