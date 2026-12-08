import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Encabezado } from '@/components/encabezado';
import { VerMas } from '@/components/filtroFechas';
import { VentanaMovimiento } from '@/components/movimientoCaja';
import { Boton, Campo, Cargando, Etiqueta, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero, fecha, hora } from '@/lib/formato';
import * as op from '@/lib/operaciones';
import { useListaPaginada } from '@/lib/paginado';
import { useSesion } from '@/lib/sesion';

type Detalle = Awaited<ReturnType<typeof op.getTurnoDetalle>>;
type Pestana = 'resumen' | 'ventas' | 'movimientos' | 'registros';

const PESTANAS: { clave: Pestana; texto: string }[] = [
  { clave: 'resumen', texto: 'Resumen' },
  { clave: 'ventas', texto: 'Ventas' },
  { clave: 'movimientos', texto: 'Movimientos de caja' },
  { clave: 'registros', texto: 'Compras, gastos y más' },
];

function Diferencia({ valor }: { valor: number | null }) {
  if (valor === null) return null;
  if (Math.abs(valor) < 0.005) return <Etiqueta texto="Cuadra" fondo="#DCFCE7" color="#166534" />;
  return valor < 0
    ? <Etiqueta texto={`Faltante ${dinero(-valor)}`} fondo="#FEE2E2" color="#B91C1C" />
    : <Etiqueta texto={`Sobrante ${dinero(valor)}`} fondo="#DBEAFE" color="#1E40AF" />;
}

// Todo lo de un turno de caja (desde el monitor de cajas): resumen, ventas, movimientos de dinero
// y lo registrado fuera de caja. Si está abierto se pueden registrar ingresos y egresos.
export default function TurnoDetallePantalla() {
  const { id, pestana: inicial } = useLocalSearchParams<{ id: string; pestana?: Pestana }>();
  const turnoId = Number(id);
  const { puede } = useSesion();
  const { width } = useWindowDimensions();
  const [datos, setDatos] = useState<Detalle | null>(null);
  const [pestana, setPestana] = useState<Pestana>(inicial ?? 'resumen');
  const [refrescando, setRefrescando] = useState(false);
  const [movimiento, setMovimiento] = useState<'ingreso' | 'egreso' | null>(null);
  const [anulando, setAnulando] = useState<op.MovimientoCaja | null>(null);
  const [motivo, setMotivo] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const pedirVentas = useCallback((page: number) => op.getVentas({ turno_id: turnoId, page, per_page: 50 }), [turnoId]);
  const ventas = useListaPaginada(pedirVentas, (r) => r.ventas);
  const cargarVentas = ventas.cargar;

  const cargar = useCallback(async () => {
    try {
      setDatos(await op.getTurnoDetalle(turnoId));
    } catch (err) {
      avisar('No se pudo cargar el turno', mensajeError(err));
    }
  }, [turnoId]);

  useFocusEffect(useCallback(() => { cargar(); cargarVentas(); }, [cargar, cargarVentas]));

  if (!datos) return <Cargando />;

  const t = datos.turno;
  const r = datos.resumen;
  const abierto = t.estado === 'abierto';
  const pideMovimientos = abierto && (puede('caja.movimientos') || puede('caja.pedir_movimientos'));
  const columnas = width >= 900 ? 4 : 2;
  const anchoTarjeta = (Math.min(width, 1100) - 32 - 10 * (columnas - 1)) / columnas;
  const vendidos = r.consumo.filter((c) => c.vendido > 0);
  const internos = r.consumo.filter((c) => c.consumo_interno > 0);

  const refrescar = async () => {
    setRefrescando(true);
    await Promise.all([cargar(), cargarVentas()]);
    setRefrescando(false);
  };

  const anular = async () => {
    if (!anulando) return;
    setOcupado(true);
    try {
      await op.anularMovimiento(anulando.id, motivo.trim());
      setAnulando(null);
      setMotivo('');
      await cargar();
    } catch (err) {
      avisar('No se pudo anular', mensajeError(err));
    } finally {
      setOcupado(false);
    }
  };

  return (
    <SafeAreaView style={e.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <Encabezado titulo={`${t.caja ?? 'Caja'} · turno #${t.id}`}
        subtitulo={abierto ? `Abierto por ${t.usuario_apertura} · ${fecha(t.abierto_at)}` : `Cerró ${t.usuario_cierre} · ${fecha(t.cerrado_at)}`}
        derecha={<Boton titulo="Actualizar" variante="contorno" chico onPress={refrescar} />} />

      <View style={e.pestanas}>
        {PESTANAS.map((p) => (
          <Pressable key={p.clave} onPress={() => setPestana(p.clave)} style={[e.chip, pestana === p.clave && e.chipActivo]}>
            <Text style={[e.chipTexto, pestana === p.clave && { color: '#fff' }]}>{p.texto}</Text>
          </Pressable>
        ))}
      </View>

      <ScrollView contentContainerStyle={e.contenido} refreshControl={<RefreshControl refreshing={refrescando} onRefresh={refrescar} />}>
        {pideMovimientos && (
          <View style={e.acciones}>
            <Boton estilo={e.accion} titulo="+ Ingreso" variante="exito" onPress={() => setMovimiento('ingreso')} />
            <Boton estilo={e.accion} titulo="− Egreso" variante="peligro" onPress={() => setMovimiento('egreso')} />
          </View>
        )}

        {pestana === 'resumen' && (
          <>
            <View style={e.tarjetas}>
              <View style={[e.tarjeta, { width: anchoTarjeta }]}><Text style={e.suave}>Fondo inicial</Text><Text style={e.valor}>{dinero(r.fondo_inicial)}</Text></View>
              <View style={[e.tarjeta, { width: anchoTarjeta }]}><Text style={e.suave}>Ventas</Text><Text style={[e.valor, { color: C.primario }]}>{dinero(r.totales.ventas)}</Text></View>
              <View style={[e.tarjeta, { width: anchoTarjeta }]}>
                <Text style={e.suave}>Ingresos / egresos</Text>
                <Text style={e.texto}><Text style={[e.negrita, { color: C.exito }]}>+{dinero(r.totales.ingresos)}</Text>  <Text style={[e.negrita, { color: C.peligro }]}>−{dinero(r.totales.egresos)}</Text></Text>
                {r.totales.devoluciones > 0 && <Text style={e.suave}>Devoluciones {dinero(r.totales.devoluciones)}</Text>}
              </View>
              <View style={[e.tarjeta, { width: anchoTarjeta }]}>
                <Text style={e.suave}>{abierto ? 'Efectivo esperado en gaveta' : 'Esperado / contado'}</Text>
                <Text style={[e.valor, { color: C.exito }]}>{dinero(abierto ? r.efectivo_esperado : t.efectivo_esperado)}</Text>
                {!abierto && <Text style={e.suave}>Contado {dinero(t.efectivo_contado)}</Text>}
                {!abierto && <Diferencia valor={t.diferencia} />}
              </View>
            </View>

            <View style={[e.columnas, width >= 900 && { flexDirection: 'row' }]}>
              <View style={[e.bloque, { flex: 1 }]}>
                <Text style={e.subtitulo}>Por forma de pago</Text>
                {r.por_metodo.length === 0 && <Text style={e.suave}>Sin movimientos</Text>}
                {r.por_metodo.map((m) => (
                  <View key={m.metodo_pago_id} style={e.fila}><Text style={[e.texto, { flex: 1 }]}>{m.nombre}</Text><Text style={[e.texto, e.negrita]}>{dinero(m.neto)}</Text></View>
                ))}
                <Text style={[e.subtitulo, { marginTop: 8 }]}>Ventas por empleado</Text>
                {r.ventas_por_usuario.length === 0 && <Text style={e.suave}>Sin ventas todavía</Text>}
                {r.ventas_por_usuario.map((v) => (
                  <View key={v.usuario_id} style={e.fila}><Text style={[e.texto, { flex: 1 }]}>{v.usuario} <Text style={e.suave}>({v.cantidad})</Text></Text><Text style={[e.texto, e.negrita]}>{dinero(v.total)}</Text></View>
                ))}
              </View>

              <View style={[e.bloque, { flex: 1 }]}>
                <Text style={e.subtitulo}>Productos vendidos</Text>
                {vendidos.length === 0 && <Text style={e.suave}>Nada vendido todavía</Text>}
                {vendidos.map((c) => (
                  <View key={c.producto_id} style={e.fila}>
                    <Text style={[e.texto, { flex: 1 }]}>{c.producto}</Text>
                    <Text style={[e.texto, e.negrita]}>{c.vendido} {c.unidad ?? ''}</Text>
                  </View>
                ))}
                {internos.length > 0 && (
                  <>
                    <Text style={[e.subtitulo, { marginTop: 8 }]}>Consumo del personal</Text>
                    {internos.map((c) => (
                      <View key={c.producto_id} style={e.fila}>
                        <Text style={[e.texto, { flex: 1 }]}>{c.producto}</Text>
                        <Text style={e.texto}>{c.consumo_interno} {c.unidad ?? ''}</Text>
                      </View>
                    ))}
                  </>
                )}
              </View>
            </View>

            <View style={e.bloque}>
              <Text style={e.subtitulo}>Arqueos ({datos.arqueos.length})</Text>
              {datos.arqueos.length === 0 && <Text style={e.suave}>Sin arqueos en este turno</Text>}
              {datos.arqueos.map((a) => (
                <View key={a.id} style={[e.fila, e.separador, { flexWrap: 'wrap' }]}>
                  <View style={{ flex: 1, minWidth: 180 }}>
                    <Text style={e.texto}>{a.tipo === 'cierre' ? 'Cierre' : 'Arqueo'} · contó {dinero(a.total_contado)}</Text>
                    <Text style={e.suave}>{fecha(a.fecha)} · {a.usuario ?? ''}{a.efectivo_esperado !== null ? ` · esperado ${dinero(a.efectivo_esperado)}` : ''}</Text>
                    {a.observaciones ? <Text style={e.suave}>{a.observaciones}</Text> : null}
                  </View>
                  <Diferencia valor={a.diferencia} />
                </View>
              ))}
            </View>
          </>
        )}

        {pestana === 'ventas' && (
          <View style={e.bloque}>
            <Text style={e.subtitulo}>
              Ventas del turno{ventas.respuesta ? ` · ${ventas.respuesta.totales.cantidad} · ${dinero(ventas.respuesta.totales.total)}` : ''}
            </Text>
            {ventas.error ? <Text style={{ color: C.peligro }}>{ventas.error}</Text> : null}
            {ventas.respuesta && ventas.items.length === 0 && <Text style={e.suave}>Sin ventas en este turno</Text>}
            {ventas.items.map((v) => {
              const estado = op.ESTADO_VENTA[v.estado];
              return (
                <Pressable key={v.id} onPress={() => router.push({ pathname: '/ventas/[id]', params: { id: String(v.id) } })}
                  style={({ pressed }) => [e.fila, e.separador, pressed && { opacity: 0.7 }]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[e.texto, v.estado !== 'completada' && { textDecorationLine: 'line-through', color: C.suave }]}>
                      {v.numero} · {hora(v.fecha)}{v.cliente ? ` · ${v.cliente}` : ''}
                    </Text>
                    <Text style={e.suave}>{v.productos} producto(s) · {v.usuario ?? ''} · {v.pagos.join(', ')}</Text>
                  </View>
                  {v.estado !== 'completada' && <Etiqueta texto={estado.texto} fondo={estado.fondo} color={estado.color} />}
                  <Text style={[e.texto, e.negrita]}>{dinero(v.total)}</Text>
                  <Text style={e.flecha}>›</Text>
                </Pressable>
              );
            })}
            <VerMas hayMas={ventas.hayMas} cargando={ventas.cargandoMas} onPress={ventas.verMas} />
          </View>
        )}

        {pestana === 'movimientos' && (
          <View style={e.bloque}>
            <Text style={e.subtitulo}>Movimientos de caja ({datos.movimientos.length})</Text>
            <Text style={e.suave}>Todo el dinero del turno: ventas, abonos, pagos, ingresos, egresos y devoluciones.</Text>
            {datos.movimientos.length === 0 && <Text style={e.suave}>Sin movimientos</Text>}
            {datos.movimientos.map((m) => (
              <View key={m.id} style={[e.fila, e.separador, m.anulado && { opacity: 0.45 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[e.texto, m.anulado && { textDecorationLine: 'line-through' }]}>{m.concepto}</Text>
                  <Text style={e.suave}>{hora(m.fecha)} · {m.tipo_texto}{m.metodo_pago ? ` · ${m.metodo_pago}` : ''}{m.usuario ? ` · ${m.usuario}` : ''}</Text>
                </View>
                <Text style={[e.monto, { color: m.entrada ? C.exito : C.peligro }]}>{m.entrada ? '+' : '−'}{dinero(m.monto)}</Text>
                {m.manual && !m.anulado && pideMovimientos && (
                  <Pressable onPress={() => { setMotivo(''); setAnulando(m); }} hitSlop={8}><Text style={e.anular}>Anular</Text></Pressable>
                )}
              </View>
            ))}
          </View>
        )}

        {pestana === 'registros' && (
          <View style={e.bloque}>
            <Text style={e.subtitulo}>Registrado durante el turno ({datos.registros.length})</Text>
            <Text style={e.suave}>Compras, gastos, entradas de inventario, producción y mermas hechas en este turno.</Text>
            {datos.registros.length === 0 && <Text style={e.suave}>Nada registrado</Text>}
            {datos.registros.map((g) => (
              <View key={`${g.tipo}-${g.id}`} style={[e.fila, e.separador, g.anulado && { opacity: 0.45 }]}>
                <View style={{ flex: 1 }}>
                  <Text style={[e.texto, g.anulado && { textDecorationLine: 'line-through' }]}>
                    {g.tipo}{g.numero ? ` ${g.numero}` : ''}{g.descripcion ? ` · ${g.descripcion}` : ''}
                  </Text>
                  <Text style={e.suave}>{hora(g.fecha)}{g.usuario ? ` · ${g.usuario}` : ''}{g.anulado ? ' · anulado' : ''}</Text>
                </View>
                {g.monto !== null && <Text style={[e.texto, e.negrita]}>{dinero(g.monto)}</Text>}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      <VentanaMovimiento turnoId={turnoId} tipo={movimiento} subtitulo={`${t.caja ?? ''} · turno de ${t.usuario_apertura ?? ''}`}
        onCerrar={() => setMovimiento(null)} onListo={() => { setMovimiento(null); cargar(); }} />

      <Ventana visible={!!anulando} titulo="Anular movimiento" subtitulo={anulando ? `${anulando.concepto} · ${dinero(anulando.monto)}` : ''} onCerrar={() => setAnulando(null)} ancho={460}
        pie={<Boton estilo={{ flex: 1 }} titulo="Anular" variante="peligro" cargando={ocupado} deshabilitado={motivo.trim().length < 3} onPress={anular} />}>
        <Campo etiqueta="Motivo" value={motivo} onChangeText={setMotivo} />
      </Ventana>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  pestanas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: 16, paddingTop: 12, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 999, backgroundColor: '#fff', borderWidth: 1, borderColor: C.borde },
  chipActivo: { backgroundColor: C.texto, borderColor: C.texto },
  chipTexto: { fontWeight: '600', color: C.texto },
  contenido: { padding: 16, gap: 14, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  accion: { flexGrow: 1, minWidth: 140 },
  tarjetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tarjeta: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 4 },
  valor: { fontSize: 22, fontWeight: '800', color: C.texto },
  columnas: { gap: 14 },
  bloque: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 8 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 },
  separador: { borderTopWidth: 1, borderColor: '#F3F4F6', paddingTop: 8 },
  suave: { fontSize: 13, color: C.suave },
  texto: { fontSize: 15, color: C.texto },
  negrita: { fontWeight: '700' },
  subtitulo: { fontSize: 17, fontWeight: '700', color: C.texto },
  monto: { fontSize: 16, fontWeight: '700' },
  anular: { color: C.peligro, fontWeight: '600' },
  flecha: { fontSize: 22, color: C.tenue },
});
