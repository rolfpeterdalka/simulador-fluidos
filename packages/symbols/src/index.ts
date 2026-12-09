/**
 * Símbolos dos componentes (19.4, 20.4): modelo, construtor, registro por
 * classe e desenho em Canvas 2D.
 */
import { registerDigital } from './families/digital.ts';
import { registerElectricComponents } from './families/electric-components.ts';
import { registerElectricRelays } from './families/electric-relays.ts';
import { registerElectricAnalog } from './families/electric-analog.ts';
import { registerElectricControl } from './families/electric-control.ts';
import { registerElectricMachines } from './families/electric-machines.ts';
import { registerElectricMeters } from './families/electric-meters.ts';
import { registerElectricSwitchgear } from './families/electric-switchgear.ts';
import { registerElectricSemiconductors } from './families/electric-semiconductors.ts';
import { registerElectricSpecial } from './families/electric-special.ts';
import { registerElectricSupply } from './families/electric-supply.ts';
import { registerElectricSwitches } from './families/electric-switches.ts';
import { registerFluidActuators } from './families/fluid-actuators.ts';
import { registerFluidInstruments } from './families/fluid-instruments.ts';
import { registerFluidProportional } from './families/fluid-proportional.ts';
import { registerFluidSupply } from './families/fluid-supply.ts';
import { registerFluidGroups } from './families/fluid-groups.ts';
import { registerFluidHydActuators } from './families/fluid-hyd-actuators.ts';
import { registerFluidHydContinuous } from './families/fluid-hyd-continuous.ts';
import { registerFluidHydSupply } from './families/fluid-hyd-supply.ts';
import { registerFluidHydValves } from './families/fluid-hyd-valves.ts';
import { registerFluidValves } from './families/fluid-valves.ts';
import { registerGrafcet } from './families/grafcet.ts';
import { registerInterfaces } from './families/interface.ts';
import { registerAutomotive } from './families/automotive.ts';
import { registerMechAnimations } from './families/mech-animations.ts';
import { registerCad } from './families/cad.ts';
import { SymbolRegistry } from './registry.ts';

export type * from './types.ts';
export { HATCH_MAX, M, WIRED } from './types.ts';
export { ANGLE_UNITS, arrowHead, DIM_TEXT, dimensionLayout, dimensionMeasure, dimensionPoints, type DimensionShape, dimensionText, LENGTH_UNITS } from './dimension.ts';
export { Sym, STATIC, markDesignations } from './draw.ts';
export { SymbolRegistry, genericSymbol } from './registry.ts';
export { dashPattern, drawSymbol, definePaletteColors, paletteColor, connectorPoint, layerMatrix, layerVisible, holds, setImageListener, cachedImage, imagesSettled, valueOf, type RenderOptions, type Values } from './render.ts';
export { valveSymbol, valveConnectors, valveConfig, defaultValveConfig, normalBox, pinCount, portDesignation, type ValveConfigDesc, type ValveSide } from './valve.ts';
export { argbToCss, capFromXml, capToXml, cssToArgb, graphicSymbolXml, shapeFromXml, shapeToXml, symbolFromXml, type XmlLike } from './xml.ts';
export { cylinderSymbol, CYLINDER_TRAVEL, type CylinderDrawing } from './cylinder.ts';
export { RULER_BAR, RULER_HEIGHT, rulerSymbol, rulerX } from './ruler.ts';
export { GRAFCET_COLORS, GRAFCET_DEFAULT_COLORS } from './families/grafcet.ts';

let standard: SymbolRegistry | undefined;

/** Registro com os símbolos de todas as famílias. */
export function standardSymbols(): SymbolRegistry {
  if (!standard) {
    standard = new SymbolRegistry();
    for (const register of [
      registerFluidSupply,
      registerFluidValves,
      registerFluidHydValves,
      registerFluidHydContinuous,
      registerFluidHydActuators,
      registerFluidHydSupply,
      registerFluidGroups,
      registerFluidInstruments,
      registerFluidProportional,
      registerFluidActuators,
      registerElectricComponents,
      registerElectricSupply,
      registerElectricSpecial,
      registerElectricSemiconductors,
      registerElectricRelays,
      registerElectricSwitches,
      registerElectricSwitchgear,
      registerElectricMeters,
      registerElectricMachines,
      registerElectricControl,
      registerElectricAnalog,
      registerDigital,
      registerInterfaces,
      registerGrafcet,
      registerAutomotive,
      registerMechAnimations,
      registerCad,
    ]) register(standard);
  }
  return standard;
}
