// Heart Rate Service (chest strap / watch broadcasting HR).

const HR_SERVICE = 0x180d;
const HR_MEASUREMENT = 0x2a37;

export async function connectHeartRate({ onData, onDisconnect }) {
  const device = await navigator.bluetooth.requestDevice({ filters: [{ services: [HR_SERVICE] }] });
  device.addEventListener('gattserverdisconnected', () => onDisconnect && onDisconnect());
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService(HR_SERVICE);
  const ch = await service.getCharacteristic(HR_MEASUREMENT);
  ch.addEventListener('characteristicvaluechanged', (e) => {
    const dv = e.target.value;
    const flags = dv.getUint8(0);
    const hr = flags & 0x01 ? dv.getUint16(1, true) : dv.getUint8(1);
    onData({ hr });
  });
  await ch.startNotifications();
  return {
    name: device.name || 'Pulsómetro',
    disconnect: () => device.gatt.connected && device.gatt.disconnect(),
  };
}
