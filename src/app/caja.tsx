import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PorComprar } from '@/components/porComprar';
import { Boton, Campo, Cargando } from '@/components/ui';
import { C, radio } from '@/constants/colores';
import { mensajeError } from '@/lib/api';
import { avisar } from '@/lib/aviso';
import { dinero, fecha } from '@/lib/formato';
import { abrirTurno, getCatalogosCaja, getTurnoActual } from '@/lib/servicios';
import { useSesion } from '@/lib/sesion';
import { Caja } from '@/lib/tipos';

type Turno = Awaited<ReturnType<typeof getTurnoActual>>;

// Caja de esta tablet y su turno. Para cobrar hace falta un turno abierto.
export default function CajaPantalla() {
  const { cajaId, cajaFija, fijarCaja, puede, usuario } = useSesion();
  const [cajas, setCajas] = useState<Caja[] | null>(null);
  const [turno, setTurno] = useState<Turno | null>(null);
  const [fondo, setFondo] = useState('');
  const [obs, setObs] = useState('');
  const [abriendo, setAbriendo] = useState(false);

  // El efectivo no se retira al cerrar: lo que quedó es el fondo del nuevo turno
  const mostrarTurno = (t: Turno | null) => {
    setTurno(t);
    setFondo(t && !t.turno && t.fondo_sugerido != null ? String(t.fondo_sugerido) : '');
    setObs('');
  };
  const quedo = turno && !turno.turno ? turno.fondo_sugerido ?? null : null;
  const fondoDistinto = quedo !== null && Math.abs(Number(fondo || 0) - quedo) >= 0.005;

  const cargar = useCallback(async () => {
    try {
      const cat = await getCatalogosCaja();
      setCajas(cat.cajas);
      if (cajaId) mostrarTurno(await getTurnoActual(cajaId));
      else mostrarTurno(null);
    } catch (e) {
      avisar('No se pudo cargar la caja', mensajeError(e));
      setCajas([]);
    }
  }, [cajaId]);

  useFocusEffect(useCallback(() => { cargar(); }, [cargar]));

  const elegir = async (id: number) => {
    if (cajaFija) return;
    await fijarCaja(id);
    mostrarTurno(await getTurnoActual(id).catch(() => null));
  };

  const abrir = async () => {
    if (!cajaId) return;
    setAbriendo(true);
    try {
      await abrirTurno(cajaId, Number(fondo || 0), obs.trim() || undefined);
      // Turno abierto: directo al menú, sin la pantalla de «Continuar»
      // (si el menú ya está atrás se regresa a él, que recarga el turno al enfocarse; si no, lo abre)
      router.dismissTo('/inicio');
    } catch (e) {
      avisar('No se pudo abrir el turno', mensajeError(e));
    } finally {
      setAbriendo(false);
    }
  };

  if (!cajas) return <Cargando />;

  // Mesero sin caja, o con su caja desactivada: no puede abrir turno
  const sinCaja = cajaFija && (!cajaId || !cajas.some((c) => c.id === cajaId));

  return (
    <SafeAreaView style={e.pantalla}>
      <ScrollView contentContainerStyle={e.contenido}>
        <Text style={e.titulo}>{cajaFija ? `Caja de ${usuario?.nombre ?? ''}` : 'Caja de esta tablet'}</Text>
        <Text style={e.suave}>
          {cajaFija ? 'Trabajas siempre en la caja que te asignó el administrador.' : 'Las ventas que se cobren aquí entran al turno de esta caja.'}
        </Text>

        {sinCaja && (
          <View style={e.bloque}>
            <Text style={e.aviso}>{cajaId ? `Tu caja asignada (${usuario?.caja_nombre ?? ''}) está desactivada.` : 'No tienes una caja asignada.'}</Text>
            <Text style={e.suave}>No puedes abrir turno. Pide al administrador que te asigne una caja en Usuarios.</Text>
          </View>
        )}

        {/* Quien elige caja (el admin): abre su turno en una caja libre; en una ocupada solo puede cerrar ese turno */}
        {!cajaFija && <Text style={e.subtitulo}>¿En qué caja vas a trabajar?</Text>}
        <View style={e.cajas}>
          {cajas.filter((c) => !cajaFija || c.id === cajaId).map((c) => {
            const t = c.turno_abierto;
            const mio = !!t && t.usuario_id === usuario?.id;
            const estado = !t ? 'Libre · puedes abrir tu turno' : mio ? 'Tu turno está abierto aquí' : `En turno de ${t.usuario} · solo puedes cerrarlo`;
            return (
              <Pressable key={c.id} onPress={() => elegir(c.id)}
                style={[e.caja, !cajaFija && t && !mio && e.cajaOcupada, cajaId === c.id && { borderColor: C.primario, backgroundColor: '#EFF6FF' }]}>
                <Text style={e.cajaNombre}>{c.nombre}</Text>
                <Text style={[e.suave, !t && { color: C.exito, fontWeight: '600' }, mio && { color: C.primario, fontWeight: '600' }]}>{estado}</Text>
              </Pressable>
            );
          })}
          {cajas.length === 0 && !cajaFija && <Text style={e.suave}>No hay cajas activas. Créalas en Ajustes › Negocio, cajas y pagos (o en la web).</Text>}
        </View>

        {cajaId && !sinCaja && turno && (
          turno.turno ? (
            turno.turno_ajeno ? (
              // Turno de otra persona: no se trabaja en él; se elige otra caja o se cierra
              <View style={e.bloque}>
                <Text style={e.subtitulo}>{turno.caja.nombre} está en el turno de {turno.turno.usuario_apertura}</Text>
                <Text style={e.suave}>Abierto {fecha(turno.turno.abierto_at)}. Ese turno no es tuyo: elige una caja libre para abrir el tuyo o, si ya terminó, ciérralo.</Text>
                {puede('caja.cerrar') && (
                  <Boton titulo={`Cerrar el turno de ${turno.turno.usuario_apertura ?? ''}`} variante="peligro" onPress={() => router.push('/turno')} />
                )}
              </View>
            ) : (
              <View style={e.bloque}>
                <Text style={e.ok}>Turno abierto por {turno.turno.usuario_apertura} · {fecha(turno.turno.abierto_at)}</Text>
              </View>
            )
          ) : (
            <View style={e.bloque}>
              <Text style={e.subtitulo}>No hay turno abierto</Text>
              {turno.turno_anterior && <Text style={e.suave}>Último cierre: {turno.turno_anterior.cerro} · {fecha(turno.turno_anterior.cerrado_at)}</Text>}

              <PorComprar titulo="Por comprar (quedó en su mínimo)" productos={turno.por_comprar ?? []} stockNegativo={turno.stock_negativo} />

              {puede('caja.abrir') ? (
                <>
                  {quedo !== null && (
                    <Text style={e.quedo}>En la caja quedaron {dinero(quedo)} del turno anterior: ese es el fondo con el que abre este turno.</Text>
                  )}
                  {/* Sin «caja.cambiar_fondo» (el mesero) no se cambia: abre con lo que quedó, o $0 la primera vez */}
                  <Campo etiqueta="Fondo inicial ($)" value={fondo} onChangeText={(v) => setFondo(v.replace(',', '.').replace(/[^0-9.]/g, ''))}
                    keyboardType="decimal-pad" placeholder="0.00" editable={puede('caja.cambiar_fondo')} />
                  {!puede('caja.cambiar_fondo') && <Text style={e.suave}>Solo el administrador puede cambiar el fondo inicial.</Text>}
                  {fondoDistinto && (
                    <>
                      <Text style={e.aviso}>Es distinto a lo que quedó ({dinero(quedo!)}). Explica por qué{puede('caja.cambiar_fondo') ? '' : '; al abrir se pedirá el código de seguridad del administrador'}.</Text>
                      <Campo etiqueta="Observaciones" value={obs} onChangeText={setObs} placeholder="El dueño retiró $… / se contó otra vez…" maxLength={500} />
                    </>
                  )}
                  <Text style={e.suave}>El turno queda a nombre de {usuario?.nombre}. Si atiende otra persona, cierra sesión y que entre con su usuario.</Text>
                  <Boton titulo={`Abrir turno de ${usuario?.nombre ?? ''}`} variante="exito" onPress={abrir} cargando={abriendo}
                    deshabilitado={fondoDistinto && obs.trim().length < 3} />
                </>
              ) : (
                <Text style={e.suave}>Pide a un cajero o encargado que abra el turno para poder cobrar. Puedes tomar órdenes igual.</Text>
              )}
            </View>
          )
        )}

        {/* Con turno abierto se continúa al menú; sin turno, el botón es para salir sin abrirlo */}
        {cajaId && !sinCaja && turno && !turno.turno
          ? <Boton titulo={puede('caja.abrir') ? 'Cancelar' : 'Volver al menú'} variante="contorno" onPress={() => router.replace('/inicio')} />
          : <Boton titulo="Continuar" onPress={() => router.replace('/inicio')} deshabilitado={!cajaId && !cajaFija} />}
      </ScrollView>
    </SafeAreaView>
  );
}

const e = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: C.fondo },
  contenido: { padding: 20, gap: 16, maxWidth: 720, width: '100%', alignSelf: 'center' },
  titulo: { fontSize: 24, fontWeight: '700', color: C.texto },
  subtitulo: { fontSize: 18, fontWeight: '700', color: C.texto },
  suave: { color: C.suave, fontSize: 14 },
  ok: { color: C.exito, fontSize: 16, fontWeight: '600' },
  quedo: { padding: 10, borderRadius: radio, backgroundColor: '#DCFCE7', color: '#166534', fontSize: 14, overflow: 'hidden' },
  aviso: { padding: 10, borderRadius: radio, backgroundColor: '#FEF3C7', color: '#92400E', fontSize: 14, overflow: 'hidden' },
  cajas: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  caja: { flexGrow: 1, minWidth: 200, padding: 16, borderRadius: radio, borderWidth: 2, borderColor: C.borde, backgroundColor: '#fff', gap: 4 },
  cajaNombre: { fontSize: 18, fontWeight: '700', color: C.texto },
  cajaOcupada: { backgroundColor: '#F9FAFB' },
  bloque: { backgroundColor: '#fff', borderRadius: radio, padding: 16, gap: 12, borderWidth: 1, borderColor: C.borde },
});
