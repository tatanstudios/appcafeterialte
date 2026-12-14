// Orden de los botones del menú de inicio: el administrador sube y baja cada uno con ↑ ↓.
// Es el mismo para todas las tablets; cada usuario sigue viendo solo los botones de sus permisos
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { Boton } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { MODULOS, ordenarModulos } from '@/lib/menu';
import * as op from '@/lib/operaciones';

const claves = (orden?: string[] | null) => ordenarModulos(orden).map((m) => m.clave);
const FABRICA = MODULOS.map((m) => m.clave);

export function OrdenMenu() {
  const [guardado, setGuardado] = useState<string[] | null>(null);
  const [lista, setLista] = useState<string[] | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(() => {
    op.getNegocio().then((n) => { const l = claves(n.orden_menu); setGuardado(l); setLista(l); })
      .catch((err) => avisar('No se pudo cargar', mensajeError(err)));
  }, []);
  useEffect(cargar, [cargar]);

  const mover = (i: number, delta: number) => setLista((l) => {
    if (!l) return l;
    const j = i + delta;
    if (j < 0 || j >= l.length) return l;
    const nueva = [...l];
    [nueva[i], nueva[j]] = [nueva[j], nueva[i]];
    return nueva;
  });

  const cambiado = !!lista && !!guardado && lista.join() !== guardado.join();
  const esFabrica = !!lista && lista.join() === FABRICA.join();

  const guardar = async () => {
    if (!lista) return;
    setGuardando(true);
    try {
      // El orden de fábrica se guarda como vacío: así un botón nuevo de una actualización cae en su lugar
      const r = await op.guardarOrdenMenu(esFabrica ? [] : lista);
      const l = claves(r.orden_menu);
      setGuardado(l);
      setLista(l);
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
        En qué orden salen los botones de la pantalla de inicio, en todas las tablets. Cada usuario sigue viendo
        solo los botones que su rol tiene permitidos, en este orden.
      </Text>
      {!lista ? <Text style={e.suave}>Cargando...</Text> : (
        <View style={e.bloque}>
          {lista.map((clave, i) => {
            const m = MODULOS.find((x) => x.clave === clave);
            if (!m) return null;
            return (
              <View key={clave} style={[e.fila, i > 0 && e.linea]}>
                <Text style={e.numero}>{i + 1}</Text>
                <View style={[e.color, { backgroundColor: m.color }]} />
                <View style={{ flex: 1 }}>
                  <Text style={e.texto}>{m.titulo}</Text>
                  <Text style={e.suave} numberOfLines={1}>{m.detalle}</Text>
                </View>
                <Pressable style={[e.flecha, i === 0 && e.apagada]} disabled={i === 0} onPress={() => mover(i, -1)}
                  accessibilityLabel={`Subir ${m.titulo}`}><Text style={e.flechaTexto}>↑</Text></Pressable>
                <Pressable style={[e.flecha, i === lista.length - 1 && e.apagada]} disabled={i === lista.length - 1} onPress={() => mover(i, 1)}
                  accessibilityLabel={`Bajar ${m.titulo}`}><Text style={e.flechaTexto}>↓</Text></Pressable>
              </View>
            );
          })}
        </View>
      )}
      <View style={e.botones}>
        {!esFabrica && lista && <Boton titulo="Orden de fábrica" variante="contorno" estilo={{ flex: 1 }} onPress={() => setLista(FABRICA)} />}
        {cambiado && <Boton titulo="Guardar orden" variante="exito" estilo={{ flex: 1 }} cargando={guardando} onPress={guardar} />}
      </View>
    </ScrollView>
  );
}

const e = StyleSheet.create({
  contenido: { padding: 12, gap: 10, maxWidth: 800, width: '100%', alignSelf: 'center' },
  bloque: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, paddingHorizontal: 12 },
  linea: { borderTopWidth: 1, borderColor: C.borde },
  numero: { width: 24, fontSize: 15, fontWeight: '700', color: C.suave, textAlign: 'center' },
  color: { width: 6, alignSelf: 'stretch', borderRadius: 3 },
  texto: { fontSize: 16, fontWeight: '700', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  flecha: { width: 48, height: 48, borderRadius: radio, backgroundColor: C.primario, alignItems: 'center', justifyContent: 'center' },
  apagada: { backgroundColor: '#E5E7EB' },
  flechaTexto: { fontSize: 22, fontWeight: '800', color: '#fff' },
  botones: { flexDirection: 'row', gap: 10 },
});
