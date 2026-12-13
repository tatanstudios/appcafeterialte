import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BotonBloquear, VentanaMiCodigoSeguridad, VentanaMiPerfil, VentanaMiPin } from '@/components/bloqueo';
import { Boton, Ventana } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { getTurnoActual } from '@/lib/servicios';
import { confirmar } from '@/lib/aviso';
import { useConexion } from '@/lib/conexion';
import { useSesion } from '@/lib/sesion';

interface Modulo { titulo: string; detalle: string; ruta: Href; color: string; permisos: string[]; sinTurno?: boolean }

// Cada módulo aparece solo si el usuario tiene alguno de sus permisos
const MODULOS: Modulo[] = [
  { titulo: 'Mesas', detalle: 'Tomar órdenes, enviar comandas y cobrar', ruta: '/mesas', color: C.ocupada, permisos: ['pos.vender'] },
  { titulo: 'Venta rápida', detalle: 'Mostrador: cobrar sin mesa', ruta: '/venta', color: C.primario, permisos: ['pos.vender'] },
  { titulo: 'Comandas enviadas', detalle: 'Las que enviaste en este turno: ver por mesa y reimprimir', ruta: '/comandas' as Href, color: '#DB2777', permisos: ['pos.vender'] },
  { titulo: 'Caja y turno', detalle: 'Ingresos, egresos, cierre y cambio de turno', ruta: '/turno', color: C.exito, permisos: ['caja.abrir', 'caja.cerrar', 'caja.movimientos', 'caja.pedir_movimientos'], sinTurno: true },
  { titulo: 'Monitor de cajas', detalle: 'Cómo va el dinero de todas las cajas', ruta: '/monitor' as Href, color: '#047857', permisos: ['caja.historial'], sinTurno: true },
  { titulo: 'Ventas', detalle: 'Historial, reimprimir y anular', ruta: '/ventas', color: '#7C3AED', permisos: ['pos.historial', 'pos.vender'] },
  { titulo: 'Clientes', detalle: 'Crédito, lo que deben y abonos', ruta: '/clientes' as Href, color: '#1D4ED8', permisos: ['clientes.ver', 'clientes.gestionar', 'cuentas_cobrar.gestionar'] },
  { titulo: 'Pedidos especiales', detalle: 'Encargos con fecha de entrega y anticipo', ruta: '/pedidos' as Href, color: '#7C3AED', permisos: ['pedidos.gestionar'] },
  { titulo: 'Compras', detalle: 'Compras, proveedores y pagos', ruta: '/compras', color: C.marca, permisos: ['compras.gestionar', 'compras.ver', 'proveedores.gestionar', 'cuentas_pagar.gestionar'] },
  { titulo: 'Gastos', detalle: 'Luz, gas, planilla y otros', ruta: '/gastos', color: C.aviso, permisos: ['gastos.registrar', 'gastos.ver', 'gastos.categorias'] },
  { titulo: 'Inventario', detalle: 'Existencias, entradas, conteo físico y kárdex', ruta: '/inventario', color: C.libre, permisos: ['inventario.ver'], sinTurno: true },
  { titulo: 'Producción', detalle: 'Lo horneado, las mermas y el resumen', ruta: '/produccion', color: '#B45309', permisos: ['produccion.registrar', 'produccion.ver', 'mermas.registrar'] },
  { titulo: 'Catálogo', detalle: 'Productos, recetas, extras y categorías', ruta: '/catalogo' as Href, color: '#4338CA', permisos: ['productos.gestionar', 'productos.ver', 'recetas.gestionar', 'mesas.configurar', 'catalogos.gestionar'], sinTurno: true },
  { titulo: 'Ajustes', detalle: 'Mesas y cocina, negocio, impresoras, usuarios y permisos', ruta: '/ajustes' as Href, color: '#4B5563', permisos: ['mesas.configurar', 'configuracion.gestionar', 'impresoras.gestionar', 'impresoras.errores', 'usuarios.gestionar', 'roles.gestionar'], sinTurno: true },
  { titulo: 'Resumen del día', detalle: 'Ventas, lo más vendido y alertas', ruta: '/resumen', color: '#0F766E', permisos: ['dashboard.ver', 'reportes.ver'], sinTurno: true },
  { titulo: 'Asistente', detalle: 'Pregúntale a la IA por ventas, utilidad y mermas', ruta: '/asistente' as Href, color: '#6D28D9', permisos: ['asistente.usar'], sinTurno: true },
  { titulo: 'Manuales', detalle: 'Cómo se usa cada parte del sistema, paso a paso', ruta: '/manuales' as Href, color: '#0369A1', permisos: ['manuales.ver'], sinTurno: true },
];

export default function Inicio() {
  const { usuario, cajaId, cajaFija, puede, salir, refrescarUsuario } = useSesion();
  const { cola } = useConexion();
  const { width } = useWindowDimensions();
  // null = todavía no se sabe; sin turno abierto solo se consulta (caja, inventario, resumen).
  // ajeno: alguien se fue sin cerrar su turno; solo se puede cerrar para abrir el propio
  const [turno, setTurno] = useState<{ caja: string; de: string | null; mio: boolean; ajeno: boolean } | null>(null);
  const [saliendo, setSaliendo] = useState(false);
  const [miPin, setMiPin] = useState(false);
  const [perfil, setPerfil] = useState(false);
  const [miCodigo, setMiCodigo] = useState(false);

  useFocusEffect(useCallback(() => {
    if (!cajaId) { setTurno(null); return; }
    getTurnoActual(cajaId)
      .then((r) => setTurno({
        caja: r.caja.nombre,
        de: r.turno?.usuario_apertura ?? null,
        mio: !!r.turno && r.turno.usuario_apertura_id === usuario?.id,
        ajeno: !!r.turno_ajeno,
      }))
      .catch(() => setTurno(null));
  }, [cajaId, usuario?.id]));

  // Permisos (el admin pudo cambiarlos): al volver a esta pantalla y cada minuto
  useFocusEffect(useCallback(() => { refrescarUsuario(); }, [refrescarUsuario]));
  useEffect(() => {
    const t = setInterval(() => { refrescarUsuario(); }, 60 * 1000);
    return () => clearInterval(t);
  }, [refrescarUsuario]);

  // Sin caja elegida todavía (primera vez en la tablet) es como no tener turno: el aviso lleva a Caja
  const sinTurno = (!cajaId && !cajaFija) || (turno !== null && turno.de === null);
  const turnoAjeno = !!turno?.ajeno;
  // Quien supervisa las cajas (el admin) no entra al turno de otro: es normal que el mesero esté
  // trabajando, así que no se le pide cerrarlo; se le lleva al monitor de cajas
  const supervisa = puede('caja.historial');

  const visibles = MODULOS.filter((m) => m.permisos.some(puede));
  const columnas = width >= 1000 ? 3 : 2;
  const ancho = (Math.min(width, 1100) - 40 - 14 * (columnas - 1)) / columnas;

  const salirYa = async () => {
    setSaliendo(false);
    if (cola.length && !(await confirmar('Ventas sin enviar', `Hay ${cola.length} venta(s) hechas sin conexión que aún no llegan al servidor. Siguen guardadas en esta tablet y se envían cuando alguien vuelva a entrar con conexión.`, 'Salir igual'))) return;
    await salir();
    router.replace('/login');
  };

  return (
    <SafeAreaView style={e.pantalla}>
      <ScrollView contentContainerStyle={e.contenido}>
        <View style={e.cabecera}>
          <View style={{ flex: 1, minWidth: 220 }}>
            <Text style={e.marca}>Panadería Eduardo</Text>
            <Text style={e.hola}>Hola, {usuario?.nombre}</Text>
            {turno ? <Text style={e.suave}>{turno.caja} · {turno.de ? `turno de ${turno.de}` : 'sin turno abierto'}</Text> : null}
          </View>
          {/* Los botones bajan a otra línea si no caben, sin aplastar el saludo */}
          <View style={e.botonesCabecera}>
            {/* El mesero tiene su caja asignada: no la elige (abre su turno con «Abrir turno» del aviso) */}
            {!cajaFija && <Boton titulo="Caja" variante="contorno" chico onPress={() => router.push('/caja')} />}
            <Boton titulo={usuario?.tiene_pin ? 'Mi PIN' : 'Crear PIN'} variante="contorno" chico onPress={() => setMiPin(true)} />
            <Boton titulo="Perfil" variante="contorno" chico onPress={() => setPerfil(true)} />
            {/* Quien autoriza (el admin) tiene además su código de seguridad, distinto del PIN */}
            {puede('pos.anular') && usuario?.tiene_codigo_seguridad && (
              <Boton titulo="Código" variante="contorno" chico onPress={() => setMiCodigo(true)} />
            )}
            <BotonBloquear />
            <Boton titulo="Salir" variante="neutro" chico onPress={() => setSaliendo(true)} />
          </View>
        </View>

        {/* Mientras el administrador no crea su código, autoriza con su PIN de entrar: se le recuerda aquí */}
        {puede('pos.anular') && !usuario?.tiene_codigo_seguridad && (
          <View style={[e.aviso, e.avisoAjeno]}>
            <View style={{ flex: 1 }}>
              <Text style={[e.avisoTitulo, { color: '#991B1B' }]}>Crea tu código de seguridad</Text>
              <Text style={[e.avisoTexto, { color: '#7F1D1D' }]}>
                Con él autorizas en la tablet de los meseros (anular, descuentos, cancelar). Es distinto de tu PIN de entrar.
              </Text>
            </View>
            <Boton titulo="Crear código" variante="peligro" onPress={() => setMiCodigo(true)} />
          </View>
        )}

        {cajaFija && !cajaId && (
          <View style={[e.aviso, e.avisoAjeno]}>
            <View style={{ flex: 1 }}>
              <Text style={[e.avisoTitulo, { color: '#991B1B' }]}>No tienes una caja asignada</Text>
              <Text style={[e.avisoTexto, { color: '#7F1D1D' }]}>
                No puedes abrir turno ni cobrar. Pide al administrador que te asigne una caja en Usuarios.
              </Text>
            </View>
          </View>
        )}

        {sinTurno && (
          <View style={e.aviso}>
            <View style={{ flex: 1 }}>
              <Text style={e.avisoTitulo}>Abre tu turno para empezar</Text>
              <Text style={e.avisoTexto}>
                {cajaFija ? '' : 'Elige en qué caja (de las que están libres). '}Todo lo que se venda, cobre o registre queda a nombre de quien abre el turno.
              </Text>
            </View>
            {puede('caja.abrir') && <Boton titulo="Abrir turno" variante="exito" onPress={() => router.push('/caja')} />}
          </View>
        )}

        {turnoAjeno && supervisa && (
          <View style={[e.aviso, e.avisoInfo]}>
            <View style={{ flex: 1 }}>
              <Text style={[e.avisoTitulo, { color: '#1E40AF' }]}>{turno?.caja} está en el turno de {turno?.de}</Text>
              <Text style={[e.avisoTexto, { color: '#1E3A8A' }]}>
                Ese turno es de {turno?.de}: tú no vendes en él. Míralo en el Monitor de cajas (ventas, pagos, ingresos y egresos).
                Para vender tú, abre tu turno en una caja libre o cierra ese turno.
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              <Boton titulo="Monitor de cajas" onPress={() => router.push('/monitor' as Href)} />
              {puede('caja.abrir') && <Boton titulo="Elegir caja" variante="contorno" chico onPress={() => router.push('/caja')} />}
              {puede('caja.cerrar') && <Boton titulo="Cerrar ese turno" variante="contorno" chico onPress={() => router.push('/turno')} />}
            </View>
          </View>
        )}

        {turnoAjeno && !supervisa && (
          <View style={[e.aviso, e.avisoAjeno]}>
            <View style={{ flex: 1 }}>
              <Text style={[e.avisoTitulo, { color: '#991B1B' }]}>La caja tiene abierto el turno de {turno?.de}</Text>
              <Text style={[e.avisoTexto, { color: '#7F1D1D' }]}>
                Se fue sin cerrarlo. Para vender, primero ciérralo contando el efectivo y luego abre tu turno.
              </Text>
            </View>
            {puede('caja.cerrar') && <Boton titulo="Cerrar ese turno" variante="peligro" onPress={() => router.push('/turno')} />}
          </View>
        )}

        <View style={e.rejilla}>
          {visibles.map((m) => {
            const bloqueado = (sinTurno || turnoAjeno || (cajaFija && !cajaId)) && !m.sinTurno;
            return (
            <Pressable key={m.titulo} onPress={() => router.push(m.ruta)} disabled={bloqueado}
              style={({ pressed }) => [e.modulo, { width: ancho, borderTopColor: m.color, opacity: bloqueado ? 0.4 : pressed ? 0.85 : 1 }]}>
              <Text style={[e.moduloTitulo, { color: m.color }]}>{m.titulo}</Text>
              <Text style={e.suave}>{bloqueado ? (turnoAjeno ? 'Necesita tu propio turno' : 'Necesita un turno abierto') : m.detalle}</Text>
            </Pressable>
            );
          })}
        </View>

        <Text style={e.pie}>Para reportes con Excel o PDF y la auditoría, abre el sistema en el navegador de la tablet.</Text>
      </ScrollView>

      {/* Salir: si su turno sigue abierto se le recuerda cerrarlo, para no dejárselo al siguiente */}
      <Ventana visible={saliendo} onCerrar={() => setSaliendo(false)} ancho={520}
        titulo={turno?.mio ? 'Tu turno sigue abierto' : 'Cerrar sesión'}
        subtitulo={turno?.mio ? undefined : `¿Salir como ${usuario?.nombre}?`}
        pie={turno?.mio ? (
          <View style={{ flex: 1, gap: 10 }}>
            <Boton titulo="Cerrar mi turno" onPress={() => { setSaliendo(false); router.push('/turno'); }} />
            <Boton titulo="Salir sin cerrar" variante="contorno" onPress={salirYa} />
          </View>
        ) : (
          <Boton estilo={{ flex: 1 }} titulo="Salir" onPress={salirYa} />
        )}>
        {turno?.mio && (
          <Text style={e.avisoTexto}>
            Si sales sin cerrarlo, quien entre después tendrá que cerrarlo y contar tu efectivo antes de poder vender.
            Sal sin cerrar solo si vas a volver a entrar enseguida.
          </Text>
        )}
      </Ventana>
      <VentanaMiPin visible={miPin} onCerrar={() => setMiPin(false)} />
      <VentanaMiPerfil visible={perfil} onCerrar={() => setPerfil(false)} />
      <VentanaMiCodigoSeguridad visible={miCodigo} onCerrar={() => setMiCodigo(false)} />
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  contenido: { padding: 20, gap: 18, maxWidth: 1100, width: '100%', alignSelf: 'center' },
  cabecera: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  botonesCabecera: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 10, flexShrink: 1 },
  marca: { fontSize: 14, fontWeight: '700', color: C.marca },
  hola: { fontSize: 26, fontWeight: '800', color: C.texto },
  suave: { fontSize: 14, color: C.suave },
  rejilla: { flexDirection: 'row', flexWrap: 'wrap', gap: 14 },
  modulo: { minHeight: 120, backgroundColor: '#fff', borderRadius: radio, borderTopWidth: 6, borderWidth: 1, borderColor: C.borde, padding: 18, gap: 6, justifyContent: 'center' },
  moduloTitulo: { fontSize: 21, fontWeight: '800' },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: radio, backgroundColor: C.marcaClaro, borderWidth: 1, borderColor: '#FCD34D' },
  avisoAjeno: { backgroundColor: '#FEE2E2', borderColor: '#FCA5A5' },
  avisoInfo: { backgroundColor: '#EFF6FF', borderColor: '#93C5FD', flexWrap: 'wrap' },
  avisoTitulo: { fontSize: 17, fontWeight: '800', color: C.marca },
  avisoTexto: { fontSize: 14, color: '#78350F' },
  pie: { fontSize: 13, color: C.tenue, textAlign: 'center' },
});
