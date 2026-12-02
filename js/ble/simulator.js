// Virtual trainer for testing without hardware. Power is controlled by the UI (slider / arrow keys).

export class SimulatedTrainer {
  constructor({ onData, onLog }) {
    this.onData = onData;
    this.log = onLog || (() => {});
    this.protocol = 'Simulador';
    this.name = 'Rodillo virtual';
    this.controllable = true;
    this.targetPower = 200;
    this.grade = 0;
    this.timer = setInterval(() => this.tick(), 250);
    this.log('Simulador activo: usa ↑/↓ o el deslizador para variar la potencia');
  }

  tick() {
    const noise = (Math.random() - 0.5) * 0.06 * this.targetPower;
    const power = Math.max(0, Math.round(this.targetPower + noise));
    // Lower cadence on steep grades, as in real life
    const cadence = power > 0 ? Math.round(92 - Math.max(0, this.grade) * 1.8 + (Math.random() - 0.5) * 4) : 0;
    this.onData({ power, cadence: Math.max(0, cadence) });
  }

  async setSimulation({ grade }) { this.grade = grade; }
  async setUserConfig() {}

  disconnect() { clearInterval(this.timer); }
}
