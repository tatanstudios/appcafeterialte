// Ventana para anular algo con motivo (compras, gastos, producción, mermas, pagos, abonos)
import { useState } from 'react';
import { Text } from 'react-native';

import { Boton, Campo, CampoSecreto, Ventana } from '@/components/ui';
import { C } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';

type Props = {
  titulo: string; subtitulo?: string; aviso?: string; textoBoton?: string; ejemplo?: string;
  // pidePin: además del motivo, quien lo hace escribe su propio PIN (abrir el cajón)
  pidePin?: boolean;
  onCerrar: () => void; onConfirmar: (motivo: string, pin: string) => Promise<{ message: string }>; onListo: () => void;
};

/** Se monta solo cuando se va a usar: así empieza siempre vacía. */
export function VentanaMotivo({ visible, ...props }: Props & { visible: boolean }) {
  return visible ? <Contenido {...props} /> : null;
}

function Contenido({ titulo, subtitulo, aviso, textoBoton = 'Anular', ejemplo = 'Se registró por error...', pidePin, onCerrar, onConfirmar, onListo }: Props) {
  const [motivo, setMotivo] = useState('');
  const [pin, setPin] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const confirmar = async () => {
    setOcupado(true);
    try {
      const r = await onConfirmar(motivo.trim(), pin.trim());
      avisar(r.message);
      onListo();
    } catch (err) {
      avisar('No se pudo completar', mensajeError(err));
    } finally {
      setOcupado(false);
    }
  };

  const listo = motivo.trim().length >= 3 && (!pidePin || pin.trim().length >= 4);

  return (
    <Ventana visible titulo={titulo} subtitulo={subtitulo} onCerrar={onCerrar} ancho={480}
      pie={<Boton estilo={{ flex: 1 }} titulo={textoBoton} variante="peligro" cargando={ocupado} deshabilitado={!listo} onPress={confirmar} />}>
      {aviso ? <Text style={{ fontSize: 14, color: C.suave }}>{aviso}</Text> : null}
      <Campo etiqueta="Motivo" value={motivo} onChangeText={setMotivo} placeholder={ejemplo} maxLength={300} autoFocus />
      {pidePin && (
        <CampoSecreto etiqueta="Tu PIN" value={pin} onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 6))}
          keyboardType="number-pad" placeholder="El PIN con el que entras" />
      )}
    </Ventana>
  );
}
