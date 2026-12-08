import { Href, router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Encabezado } from '@/components/encabezado';
import { FiltroFechas, rangoDe, VerMas } from '@/components/filtroFechas';
import { Boton, Etiqueta } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero, fecha } from '@/lib/formato';
import * as op from '@/lib/operaciones';
import { useListaPaginada } from '@/lib/paginado';
import { getCatalogosCaja } from '@/lib/servicios';
import { useSesion } from '@/lib/sesion';

type Estado = 'abierto' | 'cerrado' | undefined;
const ESTADOS: { valor: Estado; texto: string }[] = [
  { valor: undefined, texto: 'Todos' },
  { valor: 'abierto', texto: 'Abiertos' },
  { valor: 'cerrado', texto: 'Cerrados' },
];

function Chip({ texto, activo, onPress }: { texto: string; activo: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[e.chip, activo && e.chipActivo]}>
      <Text style={[e.chipTexto, activo && { color: '#fff' }]}>{texto}</Text>
    </Pressable>
  );
}

// Historial de turnos (aperturas y cierres) por fecha, caja, empleado y estado. Tocar un turno
// abre todo su detalle; los cerrados se pueden reimprimir.
export default function Cierres() {
  const { cajaId } = useSesion();
  const [rango, setRango] = useState(() => rangoDe('7'));
  const [estado, setEstado] = useState<Estado>(undefined);
  const [cajaFiltro, setCajaFiltro] = useState<number | undefined>(undefined);
  const [usuarioFiltro, setUsuarioFiltro] = useState<number | undefined>(undefined);
  const [cajas, setCajas] = useState<{ id: number; nombre: string }[]>([]);

  useEffect(() => {
    getCatalogosCaja().then((r) => setCajas(r.cajas.map((c) => ({ id: c.id, nombre: c.nombre })))).catch(() => null);
  }, []);

  const pedir = useCallback((page: number) => op.getHistorialTurnos({
    desde: rango.desde, hasta: rango.hasta, estado, caja_id: cajaFiltro, usuario_id: usuarioFiltro, page, per_page: 50,
  }), [rango, estado, cajaFiltro, usuarioFiltro]);
  const { respuesta: datos, items, error, cargar, verMas, hayMas, cargandoMas } = useListaPaginada(pedir, (r) => r.turnos);
  useEffect(() => { cargar(); }, [cargar]);

  const reimprimir = async (t: op.TurnoLista) => {
    if (!cajaId) return avisar('Elige la caja de esta tablet');
    try {
      const r = await op.imprimirCierre(t.id, cajaId);
      avisar(r.impreso ? 'Cierre impreso' : 'No se imprimió', r.impreso ? undefined : r.message);
    } catch (err) {
      avisar('No se pudo imprimir', mensajeError(err));
    }
  };

  const usuarios = datos?.usuarios ?? [];

  return (
    <SafeAreaView style={e.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <Encabezado titulo="Historial de turnos"
        subtitulo={datos ? `${datos.total ?? items.length} turno(s) · ventas de los cerrados ${dinero(datos.totales.ventas)}` : undefined} />
      <FiltroFechas valor={rango} onCambio={setRango} />

      <View style={e.filtros}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.chips}>
          {ESTADOS.map((x) => <Chip key={x.texto} texto={x.texto} activo={estado === x.valor} onPress={() => setEstado(x.valor)} />)}
          {cajas.length > 1 && (
            <>
              <View style={e.divisor} />
              <Chip texto="Todas las cajas" activo={cajaFiltro === undefined} onPress={() => setCajaFiltro(undefined)} />
              {cajas.map((c) => <Chip key={c.id} texto={c.nombre} activo={cajaFiltro === c.id} onPress={() => setCajaFiltro(c.id)} />)}
            </>
          )}
        </ScrollView>
        {usuarios.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.chips}>
            <Chip texto="Todos los empleados" activo={usuarioFiltro === undefined} onPress={() => setUsuarioFiltro(undefined)} />
            {usuarios.map((u) => <Chip key={u.id} texto={u.nombre} activo={usuarioFiltro === u.id} onPress={() => setUsuarioFiltro(u.id)} />)}
          </ScrollView>
        )}
        {datos && (
          <Text style={e.suave}>
            Faltantes <Text style={{ color: C.peligro, fontWeight: '700' }}>{dinero(datos.totales.faltantes)}</Text> · sobrantes <Text style={{ color: C.exito, fontWeight: '700' }}>{dinero(datos.totales.sobrantes)}</Text>
          </Text>
        )}
      </View>

      {error ? <Text style={e.error}>{error}</Text> : null}
      <FlatList
        data={items}
        ListFooterComponent={<VerMas hayMas={hayMas} cargando={cargandoMas} onPress={verMas} />}
        keyExtractor={(t) => String(t.id)}
        contentContainerStyle={e.lista}
        ListEmptyComponent={<Text style={e.vacio}>{datos ? 'No hay turnos con estos filtros.' : 'Cargando...'}</Text>}
        renderItem={({ item: t }) => {
          const dif = t.diferencia ?? 0;
          const abierto = t.estado === 'abierto';
          return (
            <Pressable onPress={() => router.push(`/turno-detalle?id=${t.id}` as Href)}
              style={({ pressed }) => [e.tarjeta, abierto && { borderColor: '#86EFAC' }, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={e.titulo}>{t.caja} · turno #{t.id}</Text>
                <Text style={e.suave}>Abrió {t.usuario_apertura} · {fecha(t.abierto_at)} · fondo {dinero(t.fondo_inicial)}</Text>
                {abierto
                  ? <Etiqueta texto="Abierto ahora" fondo="#DCFCE7" color="#166534" />
                  : <Text style={e.suave}>Cerró {t.usuario_cierre} · {fecha(t.cerrado_at)}</Text>}
                {!abierto && <Text style={e.suave}>Ventas {dinero(t.total_ventas)} · ingresos {dinero(t.total_ingresos)} · egresos {dinero(t.total_egresos)}</Text>}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                {!abierto && (
                  <>
                    <Text style={e.suave}>Esperado {dinero(t.efectivo_esperado)} · contado {dinero(t.efectivo_contado)}</Text>
                    {Math.abs(dif) < 0.005 ? <Etiqueta texto="Cuadra" fondo="#DCFCE7" color="#166534" />
                      : <Etiqueta texto={dif < 0 ? `Faltante ${dinero(-dif)}` : `Sobrante ${dinero(dif)}`} fondo={dif < 0 ? '#FEE2E2' : '#DBEAFE'} color={dif < 0 ? '#B91C1C' : '#1E40AF'} />}
                    <Boton titulo="Reimprimir" chico variante="contorno" onPress={() => reimprimir(t)} />
                  </>
                )}
                <Text style={e.ver}>Ver todo ›</Text>
              </View>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  filtros: { gap: 8, padding: 12, paddingBottom: 0, maxWidth: 900, width: '100%', alignSelf: 'center' },
  chips: { gap: 8, alignItems: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.borde },
  chipActivo: { backgroundColor: C.texto, borderColor: C.texto },
  chipTexto: { fontWeight: '600', color: C.texto },
  divisor: { width: 1, height: 28, backgroundColor: C.borde, marginHorizontal: 4 },
  error: { color: C.peligro, padding: 16 },
  lista: { padding: 12, gap: 8, maxWidth: 900, width: '100%', alignSelf: 'center' },
  vacio: { textAlign: 'center', color: C.suave, padding: 24 },
  tarjeta: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14 },
  titulo: { fontSize: 16, fontWeight: '700', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  ver: { fontSize: 13, fontWeight: '700', color: C.primario },
});
