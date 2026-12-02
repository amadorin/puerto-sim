// Virtual speed model: integrates the cyclist's equation of motion from power and grade.
//   m·a = P·η/v − m·g·sin(θ) − m·g·cos(θ)·Crr − ½·ρ·CdA·v²

const G = 9.81;

export const DEFAULT_PARAMS = {
  crr: 0.004,       // rolling resistance (good road tyres)
  cda: 0.32,        // aerodynamic drag area, hoods position (m²)
  rho: 1.225,       // air density (kg/m³)
  efficiency: 0.975, // drivetrain
};

export class BikePhysics {
  constructor() { this.v = 0; }

  reset() { this.v = 0; }

  /**
   * @param {number} power W
   * @param {number} grade %
   * @param {number} dt s
   * @param {{mass:number, crr?:number, cda?:number, rho?:number, efficiency?:number}} p
   * @returns {number} speed m/s
   */
  step(power, grade, dt, p) {
    const { mass, crr, cda, rho, efficiency } = { ...DEFAULT_PARAMS, ...p };
    const theta = Math.atan(grade / 100);
    const fGrav = mass * G * Math.sin(theta);
    const fRoll = this.v > 0.05 || power > 0 ? mass * G * Math.cos(theta) * crr : 0;
    const fAero = 0.5 * rho * cda * this.v * this.v;
    // Below 1 m/s cap propulsive force to avoid infinity when starting from stop
    const fProp = (power * efficiency) / Math.max(this.v, 1);
    const massEff = mass + 1.2; // rotating wheels inertia
    const a = (fProp - fGrav - fRoll - fAero) / massEff;
    this.v = Math.min(30, Math.max(0, this.v + a * dt));
    return this.v;
  }
}

/** Wind resistance coefficient (kg/m) for FTMS: 0.5·ρ·CdA */
export function windCoefficient(cda = DEFAULT_PARAMS.cda, rho = DEFAULT_PARAMS.rho) {
  return 0.5 * rho * cda;
}

/** Steady-state speed (m/s) for a given power and grade - handy for ETAs. */
export function steadySpeed(power, grade, mass, params = {}) {
  const phys = new BikePhysics();
  for (let i = 0; i < 600; i++) phys.step(power, grade, 0.5, { mass, ...params });
  return phys.v;
}
