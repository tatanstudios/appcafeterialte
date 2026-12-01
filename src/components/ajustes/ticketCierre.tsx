// Qué imprime el ticket de cierre de turno: cada sección se enciende o se apaga (también «Por comprar»).
// Lo apagado no sale en el papel, pero se sigue viendo en pantalla (Caja y turno, Inventario).
import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { Boton } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import * as op from '@/lib/operaciones';

export function TicketCierre() {
  const [secciones, setSecciones] = useState<Record<string, string> | null>(null);
  const [guardado, setGuardado] = useState<Record<string, boolean>>({});
  const [valores, setValores] = useState<Record<string, boolean>>({});
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(() => {
    op.getTicketCierre().then((r) => { setSecciones(r.secciones); setGuardado(r.data); setValores(r.data); })
      .catch((err) => avisar('No se pudo cargar', mensajeError(err)));
  }, []);
  useEffect(cargar, [cargar]);

  const cambios = Object.keys(valores).filter((k) => valores[k] !== guardado[k]).length;

  const guardar = async () => {
    setGuardando(true);
    try {
      const r = await op.guardarTicketCierre(valores);
      setGuardado(r.data);
      setValores(r.data);
      avisar(r.message);
    } catch (err) {
      avisar('No se pudo guardar', mensajeError(err));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={e.contenido}>
      <Text style={e.suave}>
        Qué se imprime en el ticket al cerrar el turno (y en el Corte X). Lo apagado no sale en el papel,
        pero se sigue viendo en la pantalla de Caja y turno.
      </Text>
      {!secciones ? <Text style={e.suave}>Cargando...</Text> : (
        <View style={e.bloque}>
          {Object.entries(secciones).map(([clave, texto]) => (
            <View key={clave} style={e.fila}>
              <View style={{ flex: 1 }}>
                <Text style={e.texto}>{texto}</Text>
                {clave === 'por_comprar' && (
                  <Text style={e.suave}>La lista de productos en su mínimo. Apagada, se sigue viendo en Inventario › En su mínimo.</Text>
                )}
              </View>
              <Switch value={!!valores[clave]} onValueChange={(v) => setValores((x) => ({ ...x, [clave]: v }))}
                trackColor={{ true: C.exito, false: '#D1D5DB' }} thumbColor="#fff" />
            </View>
          ))}
        </View>
      )}
      {cambios > 0 && <Boton titulo={`Guardar ${cambios} cambio(s)`} variante="exito" cargando={guardando} onPress={guardar} />}
    </ScrollView>
  );
}

const e = StyleSheet.create({
  contenido: { padding: 12, gap: 10, maxWidth: 800, width: '100%', alignSelf: 'center' },
  bloque: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, paddingHorizontal: 14 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1, borderColor: C.borde },
  texto: { fontSize: 15, fontWeight: '600', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
});
