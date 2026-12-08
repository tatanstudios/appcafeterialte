// Ventana para registrar un ingreso o egreso de efectivo en un turno (el propio o, desde el
// monitor de cajas, el de cualquier caja). Sin «caja.movimientos» la API pide el código del administrador.
import { useState } from 'react';

import { Boton, Campo, Ventana } from '@/components/ui';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { nuevoUuid } from '@/lib/formato';
import * as op from '@/lib/operaciones';

export function VentanaMovimiento({ turnoId, tipo, subtitulo, onCerrar, onListo }: {
  turnoId: number | null; tipo: 'ingreso' | 'egreso' | null; subtitulo?: string; onCerrar: () => void; onListo: () => void;
}) {
  const [monto, setMonto] = useState('');
  const [concepto, setConcepto] = useState('');
  const [ocupado, setOcupado] = useState(false);
  // Un uuid por ventana abierta: si se reintenta el mismo registro no se duplica
  const [uuid, setUuid] = useState(nuevoUuid);

  // Al cerrar o al registrar queda limpia para el siguiente (con uuid nuevo)
  const limpiar = () => {
    setMonto('');
    setConcepto('');
    setUuid(nuevoUuid());
  };
  const cerrar = () => {
    limpiar();
    onCerrar();
  };

  const guardar = async () => {
    if (!turnoId || !tipo) return;
    setOcupado(true);
    try {
      const r = await op.registrarMovimiento(turnoId, { uuid, tipo, monto: Number(monto), concepto: concepto.trim() });
      avisar(r.message);
      limpiar();
      onListo();
    } catch (err) {
      avisar(tipo === 'ingreso' ? 'No se pudo registrar el ingreso' : 'No se pudo registrar el egreso', mensajeError(err));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <Ventana visible={!!tipo && !!turnoId} titulo={tipo === 'ingreso' ? 'Ingreso de efectivo' : 'Egreso de efectivo'} subtitulo={subtitulo}
      onCerrar={cerrar} ancho={460}
      pie={<Boton estilo={{ flex: 1 }} titulo="Registrar" variante={tipo === 'ingreso' ? 'exito' : 'peligro'} cargando={ocupado}
        deshabilitado={!(Number(monto) > 0) || concepto.trim().length < 3} onPress={guardar} />}>
      <Campo etiqueta="Monto ($)" value={monto} onChangeText={(v) => setMonto(v.replace(',', '.').replace(/[^0-9.]/g, ''))}
        keyboardType="decimal-pad" placeholder="0.00" />
      <Campo etiqueta="Concepto" value={concepto} onChangeText={setConcepto}
        placeholder={tipo === 'ingreso' ? 'Cambio traído del banco...' : 'Retiro del dueño, pago a repartidor...'} />
    </Ventana>
  );
}
