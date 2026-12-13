import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Encabezado } from '@/components/encabezado';
import { Boton, Etiqueta, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar, confirmar } from '@/lib/aviso';
import { cantidad, hora } from '@/lib/formato';
import { getMisComandas, MiComanda, reimprimirComanda } from '@/lib/servicios';
import { useSesion } from '@/lib/sesion';
import { sinTildes } from '@/lib/texto';

// Las comandas de una mesa, de la más reciente a la más vieja
interface Mesa { id: number; nombre: string; comandas: MiComanda[]; abierta: boolean }
// Una vez que se ocupó la mesa (una orden): de la apertura al cierre, con sus comandas
interface Ocupacion { ordenId: number; numero: number; abierta: string | null; cerrada: string | null; sigue: boolean; comandas: MiComanda[] }

// «12-12 21:10»
const diaHora = (f: string | null) => (f ? `${f.slice(8, 10)}-${f.slice(5, 7)} ${f.slice(11, 16)}` : '—');

// Separa las comandas por orden; la más reciente primero, numeradas desde la más vieja (Ocupación 1, 2…)
const ocupacionesDe = (comandas: MiComanda[]): Ocupacion[] => {
  const grupos: Ocupacion[] = [];
  for (const c of comandas) {
    let g = grupos.find((x) => x.ordenId === c.orden_id);
    if (!g) {
      g = { ordenId: c.orden_id, numero: 0, abierta: c.orden_abierta_at, cerrada: c.orden_cerrada_at, sigue: c.orden_estado === 'abierta', comandas: [] };
      grupos.push(g);
    }
    g.comandas.push(c);
  }
  grupos.sort((a, b) => (b.abierta ?? '').localeCompare(a.abierta ?? ''));
  grupos.forEach((g, i) => { g.numero = grupos.length - i; });
  return grupos;
};

// Lo que se busca: mesa, número de comanda, producto, sabor o nota
// Las cuentas de la comanda: «Ticket 1» o, si mezcla, «Ticket 1 · Juan»
const cuentasDe = (c: MiComanda) => c.cuenta ?? (c.cuentas ?? []).join(' · ');

const textoDe = (c: MiComanda) => sinTildes([c.terminal, c.numero, c.area ?? '', cuentasDe(c),
  ...c.items.flatMap((i) => [i.nombre, ...i.modificadores, i.notas ?? ''])].join(' '));

// Comandas que el mesero envió en el turno abierto: por mesa, con su detalle, y reimprimirlas
export default function ComandasEnviadas() {
  const { cajaId } = useSesion();
  const [comandas, setComandas] = useState<MiComanda[] | null>(null);
  const [sinTurno, setSinTurno] = useState(false);
  const [error, setError] = useState('');
  const [buscar, setBuscar] = useState('');
  const [mesaId, setMesaId] = useState<number | null>(null);
  const [imprimiendo, setImprimiendo] = useState<number | null>(null);

  const cargar = useCallback(() => {
    getMisComandas(cajaId)
      .then((r) => { setComandas(r.comandas); setSinTurno(!r.turno); setError(''); })
      .catch((err) => setError(mensajeError(err)));
  }, [cajaId]);
  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const t = sinTildes(buscar.trim());
  const mesas = useMemo<Mesa[]>(() => {
    const porMesa = new Map<number, Mesa>();
    for (const c of comandas ?? []) {
      if (t && !textoDe(c).includes(t)) continue;
      const m = porMesa.get(c.terminal_id) ?? { id: c.terminal_id, nombre: c.terminal, comandas: [], abierta: false };
      m.comandas.push(c);
      m.abierta ||= c.orden_estado === 'abierta';
      porMesa.set(c.terminal_id, m);
    }
    return [...porMesa.values()];
  }, [comandas, t]);
  const mesa = mesas.find((m) => m.id === mesaId) ?? null;
  const ocupaciones = mesa ? ocupacionesDe(mesa.comandas) : [];

  // Tocar una comanda pregunta antes de imprimirla otra vez (sale como COPIA en su área)
  const imprimir = async (c: MiComanda) => {
    if (!(await confirmar(`¿Imprimir la comanda #${c.numero}?`, `${c.terminal} · ${c.area ?? 'General'} · enviada a las ${hora(c.enviada_at)}. Sale como COPIA en la impresora de su área.`, 'Imprimir'))) return;
    setImprimiendo(c.id);
    try {
      const r = await reimprimirComanda(c.id);
      avisar(r.impreso ? 'Comanda impresa' : 'No se imprimió', r.message);
    } catch (err) {
      avisar('No se pudo imprimir', mensajeError(err));
    } finally {
      setImprimiendo(null);
    }
  };

  return (
    <SafeAreaView style={e.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <Encabezado titulo="Comandas enviadas" subtitulo="Las que enviaste en este turno"
        derecha={<Boton titulo="Actualizar" variante="contorno" chico onPress={cargar} />} />
      <View style={e.barra}>
        <TextInput style={e.buscar} value={buscar} onChangeText={setBuscar} placeholder="Buscar mesa, número, producto o sabor"
          placeholderTextColor={C.tenue} autoCorrect={false} />
      </View>
      {error ? <Text style={e.error}>{error}</Text> : null}
      <FlatList
        data={mesas}
        keyExtractor={(m) => String(m.id)}
        contentContainerStyle={e.lista}
        ListEmptyComponent={
          <Text style={e.vacio}>
            {!comandas ? 'Cargando...' : sinTurno ? 'No hay turno abierto en tu caja: cuando se abra, aquí salen tus comandas.'
              : t ? 'Ninguna mesa coincide con la búsqueda.' : 'Todavía no has enviado comandas en este turno.'}
          </Text>
        }
        renderItem={({ item: m }) => {
          const ultima = m.comandas[0];
          const productos = m.comandas.flatMap((c) => c.items.filter((i) => !i.cancelado));
          return (
            <Pressable onPress={() => setMesaId(m.id)} style={({ pressed }) => [e.tarjeta, pressed && { opacity: 0.8 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text style={e.titulo}>{m.nombre}</Text>
                  {m.abierta ? <Etiqueta texto="Abierta" fondo="#DCFCE7" color="#166534" /> : <Etiqueta texto="Cerrada" fondo="#F3F4F6" color="#374151" />}
                </View>
                <Text style={e.suave} numberOfLines={1}>{productos.map((i) => `${cantidad(i.cantidad)} ${i.nombre}`).join(', ') || 'Sin productos'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <Text style={e.numero}>{m.comandas.length}</Text>
                <Text style={e.suave}>{m.comandas.length === 1 ? 'comanda' : 'comandas'} · {hora(ultima.enviada_at)}</Text>
                {new Set(m.comandas.map((c) => c.orden_id)).size > 1 && (
                  <Text style={e.suave}>{new Set(m.comandas.map((c) => c.orden_id)).size} ocupaciones</Text>
                )}
              </View>
            </Pressable>
          );
        }}
      />

      {mesa && (
        <Ventana visible titulo={mesa.nombre} ancho={640} onCerrar={() => setMesaId(null)}
          subtitulo={`${mesa.comandas.length} comanda(s) · ${ocupaciones.length} ${ocupaciones.length === 1 ? 'ocupación' : 'ocupaciones'} · ${mesa.abierta ? 'mesa abierta' : 'mesa cerrada'}`}>
          <Text style={e.suave}>Toca una comanda para imprimirla otra vez.</Text>
          {ocupaciones.map((o) => (
          <View key={o.ordenId} style={{ gap: 8 }}>
            {/* Una división por cada vez que se ocupó la mesa, con su hora */}
            <View style={e.division}>
              <Text style={e.divisionTitulo}>Ocupación {o.numero}</Text>
              <Text style={e.divisionHora}>
                {diaHora(o.abierta)} → {o.sigue ? 'sigue ocupada' : diaHora(o.cerrada)}
              </Text>
            </View>
          {o.comandas.map((c) => {
            const anulada = c.estado === 'cancelada';
            return (
              <Pressable key={c.id} onPress={() => !anulada && imprimir(c)} disabled={anulada || imprimiendo === c.id}
                style={({ pressed }) => [e.comanda, { borderLeftColor: c.color }, anulada && { opacity: 0.7, backgroundColor: '#FEF2F2' }, pressed && { backgroundColor: '#F9FAFB' }]}>
                <View style={e.cabeceraComanda}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text style={e.titulo}>#{c.numero} · {c.area ?? 'General'}</Text>
                    {anulada ? <Etiqueta texto="Cancelada" fondo="#FEE2E2" color="#B91C1C" /> : null}
                  </View>
                  <Text style={e.suave}>{hora(c.enviada_at)}{cuentasDe(c) ? ` · ${cuentasDe(c)}` : ''}</Text>
                </View>
                {c.items.map((i) => (
                  <View key={i.id} style={{ paddingLeft: 4 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                      <Text style={[e.texto, i.cancelado && e.tachado]}>
                        {cantidad(i.cantidad)} × {i.nombre}
                        {/* Si la comanda mezcla cuentas, cada producto dice de quién es */}
                        {!c.cuenta && i.cuenta ? <Text style={e.cuenta}>{`  · ${i.cuenta}`}</Text> : null}
                      </Text>
                      {/* Lo que el administrador canceló después de enviarlo */}
                      {i.cancelado && !anulada ? <Etiqueta texto="Cancelado" fondo="#FEE2E2" color="#B91C1C" /> : null}
                    </View>
                    {i.modificadores.map((m) => <Text key={m} style={[e.extra, i.cancelado && e.tachado]}>+ {m}</Text>)}
                    {(i.ajustes ?? []).map((a) => <Text key={a} style={e.ajuste}>! {a}</Text>)}
                    {i.notas ? <Text style={e.nota}>{i.notas}</Text> : null}
                  </View>
                ))}
                <Text style={[e.accion, anulada && { color: C.peligro }]}>
                  {anulada ? 'Cancelada: ya no se prepara' : imprimiendo === c.id ? 'Imprimiendo...' : 'Tocar para imprimir'}
                </Text>
              </Pressable>
            );
          })}
          </View>
          ))}
        </Ventana>
      )}
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  barra: { padding: 12, paddingBottom: 0, maxWidth: 900, width: '100%', alignSelf: 'center' },
  buscar: { height: 48, borderWidth: 1, borderColor: '#D1D5DB', borderRadius: radio, paddingHorizontal: 14, fontSize: 16, backgroundColor: '#fff', color: C.texto },
  error: { color: C.peligro, padding: 16 },
  lista: { padding: 12, gap: 8, maxWidth: 900, width: '100%', alignSelf: 'center' },
  vacio: { textAlign: 'center', color: C.suave, padding: 24 },
  tarjeta: { flexDirection: 'row', gap: 10, alignItems: 'center', backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, minHeight: 72 },
  titulo: { fontSize: 16, fontWeight: '700', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  numero: { fontSize: 22, fontWeight: '800', color: C.texto },
  comanda: { gap: 4, padding: 12, borderRadius: radio, borderWidth: 1, borderColor: C.borde, borderLeftWidth: 6, backgroundColor: '#fff' },
  cabeceraComanda: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 2 },
  texto: { fontSize: 15, color: C.texto },
  extra: { fontSize: 13, color: C.suave, paddingLeft: 16 },
  ajuste: { fontSize: 13, color: C.peligro, fontWeight: '700', paddingLeft: 16 },
  nota: { fontSize: 13, color: '#92400E', fontStyle: 'italic', paddingLeft: 16 },
  tachado: { textDecorationLine: 'line-through', opacity: 0.6 },
  accion: { fontSize: 13, fontWeight: '700', color: C.primario, textAlign: 'right', marginTop: 4 },
  cuenta: { fontSize: 13, fontWeight: '700', color: C.primario },
  division: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap',
    marginTop: 8, paddingVertical: 8, paddingHorizontal: 12, borderRadius: radio, backgroundColor: '#F3F4F6' },
  divisionTitulo: { fontSize: 15, fontWeight: '800', color: C.texto },
  divisionHora: { fontSize: 13, fontWeight: '600', color: C.suave },
});
