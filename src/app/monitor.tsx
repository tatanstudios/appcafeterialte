import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Encabezado } from '@/components/encabezado';
import { VentanaMovimiento } from '@/components/movimientoCaja';
import { Boton, Cargando, Etiqueta, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero, fecha, hora } from '@/lib/formato';
import * as op from '@/lib/operaciones';
import { useSesion } from '@/lib/sesion';

const CADA_SEGUNDOS = 30;

function Diferencia({ valor }: { valor: number | null }) {
  if (valor === null) return null;
  if (Math.abs(valor) < 0.005) return <Etiqueta texto="Cuadra" fondo="#DCFCE7" color="#166534" />;
  return valor < 0
    ? <Etiqueta texto={`Faltante ${dinero(-valor)}`} fondo="#FEE2E2" color="#B91C1C" />
    : <Etiqueta texto={`Sobrante ${dinero(valor)}`} fondo="#DBEAFE" color="#1E40AF" />;
}

function Metodos({ metodos }: { metodos: op.MonitorMetodo[] }) {
  if (metodos.length === 0) return <Text style={e.suave}>Sin movimientos</Text>;
  return (
    <>
      {metodos.map((m) => (
        <View key={m.metodo_pago_id ?? m.nombre} style={e.fila}>
          <Text style={[e.texto, { flex: 1 }]}>{m.nombre}{m.salidas > 0 ? <Text style={e.suave}>  (entró {dinero(m.entradas)} · salió {dinero(m.salidas)})</Text> : null}</Text>
          <Text style={[e.texto, { fontWeight: '700' }, m.neto < 0 && { color: C.peligro }]}>{dinero(m.neto)}</Text>
        </View>
      ))}
    </>
  );
}

function TarjetaCaja({ caja, onOpciones }: { caja: op.MonitorCaja; onOpciones: () => void }) {
  const t = caja.turno;
  // Mantener presionada (o tocar) la caja abre sus opciones: ingreso, egreso y todo lo del turno
  return (
    <Pressable onLongPress={onOpciones} onPress={onOpciones} delayLongPress={350}
      style={({ pressed }) => [e.bloque, t && { borderColor: '#86EFAC' }, pressed && { opacity: 0.85 }]}>
      <View style={e.fila}>
        <View style={{ flex: 1 }}>
          <Text style={e.subtitulo}>{caja.nombre}</Text>
          <Text style={e.suave}>
            {t ? `Abrió ${t.usuario_apertura} · ${fecha(t.abierto_at)}`
              : caja.ultimo_cierre ? `Cerró ${caja.ultimo_cierre.cerro} · ${fecha(caja.ultimo_cierre.cerrado_at)}` : 'Nunca se ha abierto'}
          </Text>
        </View>
        {t ? <Etiqueta texto="Abierta" fondo="#DCFCE7" color="#166534" /> : <Etiqueta texto="Cerrada" fondo="#F3F4F6" color="#4B5563" />}
        {!caja.activo && <Etiqueta texto="Desactivada" fondo="#FEF3C7" color="#92400E" />}
      </View>

      <View style={e.gaveta}>
        <Text style={e.suave}>{t ? 'Efectivo que debería haber en la gaveta' : 'Efectivo que quedó en la gaveta'}</Text>
        <Text style={e.valor}>{caja.efectivo_en_gaveta !== null ? dinero(caja.efectivo_en_gaveta) : '—'}</Text>
        {t && <Text style={e.suave}>Fondo {dinero(t.fondo_inicial)} + efectivo que entró − lo que salió</Text>}
      </View>

      {t ? (
        <>
          <View style={e.cifras}>
            <View style={e.cifra}><Text style={e.suave}>Ventas</Text><Text style={[e.texto, e.negrita, { color: C.primario }]}>{dinero(t.ventas)}</Text><Text style={e.suave}>{t.num_ventas} ticket(s)</Text></View>
            <View style={e.cifra}><Text style={e.suave}>Ingresos</Text><Text style={[e.texto, e.negrita, { color: C.exito }]}>{dinero(t.ingresos)}</Text></View>
            <View style={e.cifra}><Text style={e.suave}>Egresos y gastos</Text><Text style={[e.texto, e.negrita, { color: C.peligro }]}>{dinero(t.egresos)}</Text></View>
            <View style={e.cifra}><Text style={e.suave}>Devoluciones</Text><Text style={[e.texto, e.negrita]}>{dinero(t.devoluciones)}</Text></View>
          </View>

          <Text style={e.seccion}>POR FORMA DE PAGO</Text>
          <Metodos metodos={t.por_metodo} />

          {t.ventas_por_usuario.length > 0 && (
            <>
              <Text style={e.seccion}>VENTAS POR EMPLEADO</Text>
              {t.ventas_por_usuario.map((u, i) => (
                <View key={i} style={e.fila}>
                  <Text style={[e.texto, { flex: 1 }]}>{u.usuario ?? '—'} <Text style={e.suave}>({u.cantidad})</Text></Text>
                  <Text style={[e.texto, e.negrita]}>{dinero(u.total)}</Text>
                </View>
              ))}
            </>
          )}

          <View style={[e.fila, { flexWrap: 'wrap' }]}>
            {t.ultimo_arqueo
              ? <><Text style={e.suave}>Último arqueo {fecha(t.ultimo_arqueo.fecha)}: contó {dinero(t.ultimo_arqueo.total_contado)}</Text><Diferencia valor={t.ultimo_arqueo.diferencia} /></>
              : <Text style={e.suave}>Sin arqueos en este turno</Text>}
          </View>
        </>
      ) : caja.ultimo_cierre && (
        <View style={[e.fila, { flexWrap: 'wrap' }]}>
          <Text style={e.suave}>Último turno: ventas {dinero(caja.ultimo_cierre.total_ventas)}</Text>
          <Diferencia valor={caja.ultimo_cierre.diferencia} />
        </View>
      )}
      <Text style={e.pista}>Mantén presionada para ingreso, egreso y ver todo el turno</Text>
    </Pressable>
  );
}

// Monitor de cajas: el administrador ve en vivo cómo va el dinero de todas las cajas
export default function Monitor() {
  const { width } = useWindowDimensions();
  const [datos, setDatos] = useState<op.MonitorCajas | null>(null);
  const [refrescando, setRefrescando] = useState(false);
  const avisado = useRef(false);
  const { puede } = useSesion();
  const [opciones, setOpciones] = useState<op.MonitorCaja | null>(null);
  const [movimiento, setMovimiento] = useState<{ caja: op.MonitorCaja; tipo: 'ingreso' | 'egreso' } | null>(null);
  const pideMovimientos = puede('caja.movimientos') || puede('caja.pedir_movimientos');

  const cargar = useCallback(async () => {
    try {
      setDatos(await op.getMonitorCajas());
      avisado.current = false;
    } catch (err) {
      // En el refresco automático no se insiste con el aviso si sigue fallando
      if (!avisado.current) avisar('No se pudo cargar el monitor', mensajeError(err));
      avisado.current = true;
    }
  }, []);

  // Se actualiza al entrar y cada 30 s mientras la pantalla está abierta
  useFocusEffect(useCallback(() => {
    cargar();
    const id = setInterval(cargar, CADA_SEGUNDOS * 1000);
    return () => clearInterval(id);
  }, [cargar]));

  if (!datos) return <Cargando />;

  const r = datos.resumen;
  const columnas = width >= 900 ? 4 : 2;
  const ancho = (Math.min(width, 1100) - 32 - 10 * (columnas - 1)) / columnas;

  return (
    <SafeAreaView style={e.pantalla} edges={['top', 'left', 'right', 'bottom']}>
      <Encabezado titulo="Monitor de cajas" subtitulo={`Actualizado ${hora(datos.generado)} · se refresca cada ${CADA_SEGUNDOS} s`}
        derecha={
          <>
            <Boton titulo="Historial de turnos" variante="contorno" chico onPress={() => router.push('/cierres' as Href)} />
            <Boton titulo="Actualizar" variante="contorno" chico onPress={cargar} />
          </>
        } />
      <ScrollView contentContainerStyle={e.contenido}
        refreshControl={<RefreshControl refreshing={refrescando} onRefresh={async () => { setRefrescando(true); await cargar(); setRefrescando(false); }} />}>
        <View style={e.tarjetas}>
          <View style={[e.tarjeta, { width: ancho }]}>
            <Text style={e.suave}>Ventas de hoy</Text>
            <Text style={[e.valor, { color: C.primario }]}>{dinero(r.ventas_hoy)}</Text>
            <Text style={e.suave}>{r.num_ventas_hoy} ticket(s){r.devoluciones_hoy > 0 ? ` · devoluciones ${dinero(r.devoluciones_hoy)}` : ''}</Text>
          </View>
          <View style={[e.tarjeta, { width: ancho }]}>
            <Text style={e.suave}>Efectivo en las cajas</Text>
            <Text style={e.valor}>{dinero(r.efectivo_en_cajas)}</Text>
            <Text style={e.suave}>Suma de todas las gavetas</Text>
          </View>
          <View style={[e.tarjeta, { width: ancho }]}>
            <Text style={e.suave}>Cajas abiertas</Text>
            <Text style={e.valor}>{r.cajas_abiertas} <Text style={[e.suave, { fontSize: 16 }]}>de {r.cajas}</Text></Text>
          </View>
          <View style={[e.tarjeta, { width: ancho }]}>
            <Text style={e.suave}>Otros movimientos de hoy</Text>
            <Text style={e.texto}><Text style={[e.negrita, { color: C.exito }]}>+{dinero(r.ingresos_hoy)}</Text> ingresos</Text>
            <Text style={e.texto}><Text style={[e.negrita, { color: C.peligro }]}>−{dinero(r.egresos_hoy)}</Text> egresos y gastos</Text>
          </View>
        </View>

        <View style={e.bloque}>
          <Text style={e.subtitulo}>Hoy por forma de pago (todas las cajas)</Text>
          <Metodos metodos={r.por_metodo_hoy} />
        </View>

        <View style={[e.columnas, width >= 900 && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {datos.cajas.map((c) => (
            <View key={c.id} style={width >= 900 ? { width: (Math.min(width, 1100) - 32 - 14) / 2 } : undefined}>
              <TarjetaCaja caja={c} onOpciones={() => setOpciones(c)} />
            </View>
          ))}
        </View>

        <View style={e.bloque}>
          <View style={e.fila}>
            <Text style={[e.subtitulo, { flex: 1 }]}>Últimos cierres</Text>
            <Boton titulo="Ver historial por fecha" variante="contorno" chico onPress={() => router.push('/cierres' as Href)} />
          </View>
          {datos.cierres_recientes.length === 0 && <Text style={e.suave}>Todavía no hay cierres</Text>}
          {datos.cierres_recientes.map((t) => (
            <Pressable key={t.id} onPress={() => router.push(`/turno-detalle?id=${t.id}` as Href)}
              style={({ pressed }) => [e.fila, e.separador, pressed && { opacity: 0.7 }]}>
              <View style={{ flex: 1 }}>
                <Text style={e.texto}>{t.caja} · turno #{t.id}</Text>
                <Text style={e.suave}>Cerró {t.usuario_cierre} · {fecha(t.cerrado_at)} · ventas {dinero(t.total_ventas)}</Text>
                <Text style={e.suave}>Esperado {dinero(t.efectivo_esperado)} · contado {dinero(t.efectivo_contado)}</Text>
              </View>
              <Diferencia valor={t.diferencia} />
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <Ventana visible={!!opciones} titulo={opciones?.nombre ?? ''} onCerrar={() => setOpciones(null)} ancho={420}
        subtitulo={opciones?.turno ? `Turno de ${opciones.turno.usuario_apertura} · ${fecha(opciones.turno.abierto_at)}`
          : opciones?.ultimo_cierre ? `Cerrada · último turno #${opciones.ultimo_cierre.id}` : 'Sin turnos'}>
        {opciones && (() => {
          const turnoId = opciones.turno?.id ?? opciones.ultimo_cierre?.id ?? null;
          const ver = (pestana: 'resumen' | 'ventas' | 'movimientos' | 'registros') => {
            setOpciones(null);
            router.push(`/turno-detalle?id=${turnoId}&pestana=${pestana}` as Href);
          };
          return (
            <View style={{ gap: 10 }}>
              {opciones.turno && pideMovimientos && (
                <View style={e.opcionesFila}>
                  <Boton estilo={{ flex: 1 }} titulo="+ Ingreso" variante="exito"
                    onPress={() => { setMovimiento({ caja: opciones, tipo: 'ingreso' }); setOpciones(null); }} />
                  <Boton estilo={{ flex: 1 }} titulo="− Egreso" variante="peligro"
                    onPress={() => { setMovimiento({ caja: opciones, tipo: 'egreso' }); setOpciones(null); }} />
                </View>
              )}
              {!opciones.turno && <Text style={e.suave}>La caja está cerrada: para registrar ingresos o egresos primero hay que abrir un turno.</Text>}
              {turnoId ? (
                <>
                  <Boton titulo={opciones.turno ? 'Ver todo el turno' : 'Ver el último turno'} variante="contorno" onPress={() => ver('resumen')} />
                  <Boton titulo="Ventas (qué vendió)" variante="contorno" onPress={() => ver('ventas')} />
                  <Boton titulo="Movimientos de caja (pagos, ingresos, egresos)" variante="contorno" onPress={() => ver('movimientos')} />
                  <Boton titulo="Compras, gastos y más" variante="contorno" onPress={() => ver('registros')} />
                </>
              ) : null}
            </View>
          );
        })()}
      </Ventana>

      <VentanaMovimiento turnoId={movimiento?.caja.turno?.id ?? null} tipo={movimiento?.tipo ?? null}
        subtitulo={movimiento ? `${movimiento.caja.nombre} · turno de ${movimiento.caja.turno?.usuario_apertura ?? ''}` : undefined}
        onCerrar={() => setMovimiento(null)} onListo={() => { setMovimiento(null); cargar(); }} />
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  contenido: { padding: 16, gap: 14, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  tarjetas: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tarjeta: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 4 },
  valor: { fontSize: 26, fontWeight: '800', color: C.texto },
  suave: { fontSize: 13, color: C.suave },
  texto: { fontSize: 15, color: C.texto },
  negrita: { fontWeight: '700' },
  subtitulo: { fontSize: 17, fontWeight: '700', color: C.texto },
  seccion: { fontSize: 12, fontWeight: '700', color: C.suave, marginTop: 6 },
  columnas: { gap: 14 },
  bloque: { backgroundColor: '#fff', borderRadius: radio, borderWidth: 1, borderColor: C.borde, padding: 14, gap: 8 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 },
  separador: { borderTopWidth: 1, borderColor: C.borde, paddingTop: 8 },
  gaveta: { backgroundColor: C.fondo, borderRadius: radio, padding: 12, gap: 2 },
  cifras: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  cifra: { minWidth: 110, flexGrow: 1 },
  pista: { fontSize: 12, color: C.tenue, textAlign: 'center', marginTop: 4 },
  opcionesFila: { flexDirection: 'row', gap: 10 },
});
