import { router } from 'expo-router';
import { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { BotonBloquear } from '@/components/bloqueo';
import { EstadoConexion } from '@/components/estadoConexion';
import { Boton } from '@/components/ui';
import { C } from '@/constants/colores';

/** Barra superior de cada módulo: volver, título y acciones a la derecha. */
export function Encabezado({ titulo, subtitulo, derecha, volverA = '/inicio' }: {
  titulo: string; subtitulo?: string; derecha?: ReactNode; volverA?: '/inicio' | '/mesas' | null;
}) {
  const volver = () => (router.canGoBack() ? router.back() : volverA && router.replace(volverA));
  // En teléfono no caben título y botones en una fila: las acciones bajan a una segunda
  // fila que se desliza a los lados. En tablet todo queda en una sola barra.
  const { width } = useWindowDimensions();
  const angosto = width < 700;
  return (
    <View style={e.contenedor}>
      <View style={e.barra}>
        {volverA !== null && <Boton titulo="‹" variante="contorno" chico onPress={volver} estilo={{ minWidth: 48 }} />}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={e.titulo} numberOfLines={1}>{titulo}</Text>
          {subtitulo ? <Text style={e.subtitulo} numberOfLines={1}>{subtitulo}</Text> : null}
        </View>
        <EstadoConexion />
        {!angosto && derecha}
        <BotonBloquear />
      </View>
      {angosto && derecha ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={e.acciones}>
          {derecha}
        </ScrollView>
      ) : null}
    </View>
  );
}

const e = StyleSheet.create({
  contenedor: { backgroundColor: '#fff', borderBottomWidth: 1, borderColor: C.borde },
  barra: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingVertical: 10 },
  acciones: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14, paddingBottom: 10 },
  titulo: { fontSize: 20, fontWeight: '800', color: C.texto },
  subtitulo: { fontSize: 13, color: C.suave },
});
